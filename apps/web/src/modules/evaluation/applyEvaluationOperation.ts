import 'server-only'
import * as v from 'valibot'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { logAuditAsync } from '@/services/audit-log/server'
import {
  EVALUATION_TYPES,
  getEvaluationRejectionReason,
  isSameEvaluationContent,
} from '@/services/evaluation/policy'

const uuid = v.pipe(v.string(), v.uuid('Identifiant invalide'))

export const syncEvaluationPayloadSchema = v.object({
  id: uuid,
  classroomId: uuid,
  subjectId: uuid,
  termId: uuid,
  type: v.picklist(EVALUATION_TYPES, 'Type d’évaluation invalide'),
  title: v.optional(v.nullable(v.pipe(v.string(), v.trim()))),
  coefficient: v.number(),
  maxScore: v.number(),
  heldAt: v.optional(v.nullable(v.string())),
  baseUpdatedAt: v.optional(v.nullable(v.string())),
})

export type SyncEvaluationPayload = v.InferOutput<typeof syncEvaluationPayloadSchema>

export type ApplySyncResult = {
  rejectedReason: string | null
  updatedAt?: string
  currentUpdatedAt?: string
}

async function isTeacherAssignedToClassSubject(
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

  const [classSubject, slot] = await Promise.all([
    prisma.classSubject.findFirst({
      where: { schoolId, classroomId, subjectId, teacherId: teacher.id },
      select: { id: true },
    }),
    prisma.timetableSlot.findFirst({
      where: { schoolId, classroomId, subjectId, teacherId: teacher.id, deletedAt: null, isActive: true },
      select: { id: true },
    }),
  ])
  return Boolean(classSubject || slot)
}

export async function applyEvaluationOperation(
  actor: { schoolId: string; userId: string; isOwnershipScoped: boolean },
  payload: SyncEvaluationPayload,
): Promise<ApplySyncResult> {
  const heldAtDate = payload.heldAt ? new Date(payload.heldAt) : null
  const normalizedTitle = payload.title?.trim() || null

  const [classroom, subject, term, council, existing, bucketCount, assigned] = await Promise.all([
    prisma.classroom.findFirst({
      where: { id: payload.classroomId, schoolId: actor.schoolId, deletedAt: null },
      select: { id: true },
    }),
    prisma.subject.findFirst({
      where: { id: payload.subjectId, schoolId: actor.schoolId },
      select: { id: true },
    }),
    prisma.term.findFirst({
      where: { id: payload.termId, schoolId: actor.schoolId },
      select: {
        id: true,
        startDate: true,
        endDate: true,
        academicYear: { select: { isCurrent: true } },
      },
    }),
    prisma.classCouncil.findUnique({
      where: { classroomId_termId: { classroomId: payload.classroomId, termId: payload.termId } },
      select: { isClosed: true },
    }),
    prisma.evaluation.findFirst({
      where: { id: payload.id, schoolId: actor.schoolId, deletedAt: null },
      select: {
        id: true,
        classroomId: true,
        subjectId: true,
        termId: true,
        type: true,
        title: true,
        coefficient: true,
        maxScore: true,
        heldAt: true,
        isLocked: true,
        updatedAt: true,
        _count: { select: { grades: true } },
      },
    }),
    prisma.evaluation.count({
      where: {
        schoolId: actor.schoolId,
        classroomId: payload.classroomId,
        subjectId: payload.subjectId,
        termId: payload.termId,
        deletedAt: null,
      },
    }),
    actor.isOwnershipScoped
      ? isTeacherAssignedToClassSubject(
          actor.schoolId,
          actor.userId,
          payload.classroomId,
          payload.subjectId,
        )
      : Promise.resolve(true),
  ])

  const sameContent = existing
    ? isSameEvaluationContent(existing, {
        classroomId: payload.classroomId,
        subjectId: payload.subjectId,
        termId: payload.termId,
        type: payload.type,
        title: normalizedTitle,
        coefficient: payload.coefficient,
        maxScore: payload.maxScore,
        heldAt: heldAtDate,
      })
    : false

  const isUpdateWithBase = Boolean(payload.baseUpdatedAt)

  const rejection = getEvaluationRejectionReason({
    input: {
      type: payload.type,
      title: normalizedTitle,
      maxScore: payload.maxScore,
      coefficient: payload.coefficient,
      heldAt: heldAtDate,
    },
    classroomExists: Boolean(classroom),
    subjectExists: Boolean(subject),
    termExists: Boolean(term),
    isOwnershipScoped: actor.isOwnershipScoped,
    teacherAssignedToClassSubject: assigned,
    termInCurrentYear: Boolean(term?.academicYear.isCurrent),
    councilClosed: Boolean(council?.isClosed),
    termStartDate: term?.startDate ?? null,
    termEndDate: term?.endDate ?? null,
    existingCountInBucket: bucketCount,
    existing: existing
      ? {
          isLocked: existing.isLocked,
          gradeCount: existing._count.grades,
          maxScore: existing.maxScore,
          coefficient: existing.coefficient,
          sameContent,
        }
      : null,
    isUpdateWithBase,
  })

  if (rejection) return { rejectedReason: rejection }

  // Cas 1 : évaluation déjà existante
  if (existing) {
    // Rejeu idempotent d'une création (D8b)
    if (!isUpdateWithBase && sameContent) {
      return { rejectedReason: null, updatedAt: existing.updatedAt.toISOString() }
    }
    // Concurrence optimiste sur modification
    if (isUpdateWithBase && existing.updatedAt.toISOString() !== payload.baseUpdatedAt) {
      return {
        rejectedReason: 'L’évaluation a changé depuis la dernière synchronisation.',
        currentUpdatedAt: existing.updatedAt.toISOString(),
      }
    }

    const updated = await prisma.evaluation.update({
      where: { id: existing.id },
      data: {
        title: normalizedTitle,
        heldAt: heldAtDate,
        ...(existing._count.grades === 0
          ? { maxScore: payload.maxScore, coefficient: payload.coefficient }
          : {}),
      },
      select: { id: true, updatedAt: true },
    })

    invalidateEvent('EVALUATION_UPDATED', actor.schoolId, updated.id)
    logAuditAsync({
      userId: actor.userId,
      schoolId: actor.schoolId,
      action: 'UPDATE',
      resource: 'EVALUATION',
      resourceId: updated.id,
      details: {
        source: 'sync',
        before: { title: existing.title, maxScore: existing.maxScore, coefficient: existing.coefficient },
        after: { title: normalizedTitle, maxScore: payload.maxScore, coefficient: payload.coefficient },
      },
    })
    return { rejectedReason: null, updatedAt: updated.updatedAt.toISOString() }
  }

  // Cas 2 : création avec l'UUID v7 fourni par le client (D8b)
  const created = await prisma.evaluation.create({
    data: {
      id: payload.id,
      schoolId: actor.schoolId,
      classroomId: payload.classroomId,
      subjectId: payload.subjectId,
      termId: payload.termId,
      type: payload.type,
      title: normalizedTitle,
      coefficient: payload.coefficient,
      maxScore: payload.maxScore,
      heldAt: heldAtDate,
    },
    select: { id: true, updatedAt: true },
  })

  invalidateEvent('EVALUATION_CREATED', actor.schoolId)
  logAuditAsync({
    userId: actor.userId,
    schoolId: actor.schoolId,
    action: 'CREATE',
    resource: 'EVALUATION',
    resourceId: created.id,
    details: {
      source: 'sync',
      classroomId: payload.classroomId,
      subjectId: payload.subjectId,
      termId: payload.termId,
      type: payload.type,
      maxScore: payload.maxScore,
      coefficient: payload.coefficient,
    },
  })

  return { rejectedReason: null, updatedAt: created.updatedAt.toISOString() }
}
