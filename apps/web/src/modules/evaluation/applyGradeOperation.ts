import 'server-only'
import * as v from 'valibot'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { logAuditAsync } from '@/services/audit-log/server'
import { getGradeRejectionReason, type GradeStatusValue } from '@/services/grade/policy'
import type { ApplySyncResult } from './applyEvaluationOperation'

const uuid = v.pipe(v.string(), v.uuid('Identifiant invalide'))

const GRADE_STATUSES = ['GRADED', 'ABSENT', 'EXCUSED', 'NOT_GRADED'] as const

export const syncGradePayloadSchema = v.object({
  evaluationId: uuid,
  enrollmentId: uuid,
  status: v.picklist(GRADE_STATUSES, 'Statut de note invalide'),
  score: v.optional(v.nullable(v.number())),
  remark: v.optional(v.nullable(v.pipe(v.string(), v.trim()))),
  baseUpdatedAt: v.optional(v.nullable(v.string())),
})

export type SyncGradePayload = v.InferOutput<typeof syncGradePayloadSchema>

async function isTeacherAssigned(
  schoolId: string,
  userId: string,
  classroomId: string,
  subjectId: string,
): Promise<boolean> {
  const teacher = await prisma.teacher.findFirst({
    where: { schoolId, userId, deletedAt: null },
    select: { id: true },
  })
  if (!teacher) return false

  const [cs, slot] = await Promise.all([
    prisma.classSubject.findFirst({
      where: { schoolId, classroomId, subjectId, teacherId: teacher.id },
      select: { id: true },
    }),
    prisma.timetableSlot.findFirst({
      where: { schoolId, classroomId, subjectId, teacherId: teacher.id, deletedAt: null, isActive: true },
      select: { id: true },
    }),
  ])
  return Boolean(cs || slot)
}

export async function applyGradeOperation(
  actor: { schoolId: string; userId: string; isOwnershipScoped: boolean },
  payload: SyncGradePayload,
): Promise<ApplySyncResult> {
  const [evaluation, enrollment, existing] = await Promise.all([
    prisma.evaluation.findFirst({
      where: { id: payload.evaluationId, schoolId: actor.schoolId, deletedAt: null },
      select: {
        id: true,
        classroomId: true,
        subjectId: true,
        maxScore: true,
        isLocked: true,
      },
    }),
    prisma.enrollment.findFirst({
      where: { id: payload.enrollmentId, schoolId: actor.schoolId, deletedAt: null },
      select: { id: true, classroomId: true, status: true },
    }),
    prisma.grade.findUnique({
      where: {
        evaluationId_enrollmentId: {
          evaluationId: payload.evaluationId,
          enrollmentId: payload.enrollmentId,
        },
      },
      select: {
        id: true,
        schoolId: true,
        status: true,
        score: true,
        remark: true,
        updatedAt: true,
      },
    }),
  ])

  const assigned =
    actor.isOwnershipScoped && evaluation
      ? await isTeacherAssigned(
          actor.schoolId,
          actor.userId,
          evaluation.classroomId,
          evaluation.subjectId,
        )
      : !actor.isOwnershipScoped

  const rejection = getGradeRejectionReason({
    evaluationExists: Boolean(evaluation),
    evaluationIsLocked: Boolean(evaluation?.isLocked),
    evaluationMaxScore: evaluation?.maxScore ?? 20,
    evaluationClassroomId: evaluation?.classroomId ?? null,
    enrollmentExists: Boolean(enrollment),
    enrollmentIsActive: enrollment?.status === 'ACTIVE',
    enrollmentClassroomId: enrollment?.classroomId ?? null,
    isOwnershipScoped: actor.isOwnershipScoped,
    teacherAssignedToClassSubject: assigned,
    status: payload.status as GradeStatusValue,
    score: payload.score ?? null,
    remark: payload.remark ?? null,
  })
  if (rejection) return { rejectedReason: rejection }

  // D9 : concurrence optimiste stricte (jamais dernier écrivain gagne).
  if (existing && existing.schoolId === actor.schoolId) {
    const serverUpdatedAt = existing.updatedAt.toISOString()
    if (payload.baseUpdatedAt !== serverUpdatedAt) {
      return {
        rejectedReason: 'La note a changé depuis la dernière synchronisation.',
        currentUpdatedAt: serverUpdatedAt,
      }
    }
  }

  const normalizedScore = payload.status === 'GRADED' ? (payload.score ?? null) : null
  const normalizedRemark = payload.remark?.trim() || null

  const saved = await prisma.grade.upsert({
    where: {
      evaluationId_enrollmentId: {
        evaluationId: payload.evaluationId,
        enrollmentId: payload.enrollmentId,
      },
    },
    create: {
      schoolId: actor.schoolId,
      evaluationId: payload.evaluationId,
      enrollmentId: payload.enrollmentId,
      status: payload.status,
      score: normalizedScore,
      remark: normalizedRemark,
    },
    update: {
      status: payload.status,
      score: normalizedScore,
      remark: normalizedRemark,
    },
    select: { id: true, updatedAt: true },
  })

  invalidateEvent('GRADE_SAVED', actor.schoolId)
  logAuditAsync({
    userId: actor.userId,
    schoolId: actor.schoolId,
    action: existing ? 'UPDATE' : 'CREATE',
    resource: 'GRADE',
    resourceId: saved.id,
    details: {
      source: 'sync',
      evaluationId: payload.evaluationId,
      enrollmentId: payload.enrollmentId,
      before: existing ? { status: existing.status, score: existing.score, remark: existing.remark } : null,
      after: { status: payload.status, score: normalizedScore, remark: normalizedRemark },
    },
  })

  return { rejectedReason: null, updatedAt: saved.updatedAt.toISOString() }
}
