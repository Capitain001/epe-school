import 'server-only'
import * as v from 'valibot'
import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import type { EnrollmentMovementType, Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { AppError, afterCommit } from '@/utils/server/error'
import { CURRENT_ENROLLMENT } from '@/services/enrollment/scope'
import { createEnrollmentInTx } from '@/services/enrollment/server'
import { findApplicableFeeStructures } from '@/services/fee-structure/server'
import { createStudentFeesInTx } from '@/services/student-fee/server'
import {
  MAX_BULK_ENROLLMENT_STUDENTS,
  planBulkEnrollment,
  type BulkEnrollmentAssignment,
  type BulkEnrollmentClassroomInfo,
  type BulkEnrollmentMovementType,
  type BulkEnrollmentPlan,
  type BulkEnrollmentStudentInfo,
} from './planBulkEnrollmentPolicy'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))
const isoDate = v.pipe(v.string(), v.regex(/^\d{4}-\d{2}-\d{2}$/, 'Date attendue au format AAAA-MM-JJ'))

const movementTypes = [
  'NEW_ENROLLMENT',
  'TRANSFER_IN',
  'READMISSION',
  'RE_ENROLLMENT',
  'PROMOTION',
  'REPEAT',
] as const

export const enrollStudentsInBulkSchema = v.object({
  classroomId: v.optional(id),
  studentIds: v.optional(v.array(id)),
  assignments: v.optional(
    v.array(
      v.object({
        studentId: id,
        classroomId: id,
      }),
    ),
  ),
  movementType: v.optional(v.picklist(movementTypes, 'Type de mouvement invalide'), 'NEW_ENROLLMENT'),
  entryDate: v.optional(isoDate),
  isRepeater: v.optional(v.boolean(), false),
  generateFees: v.optional(v.boolean(), false),
  dryRun: v.optional(v.boolean(), true),
})

export type EnrollStudentsInBulkInput = v.InferInput<typeof enrollStudentsInBulkSchema>
export type EnrollStudentsInBulkOutput = v.InferOutput<typeof enrollStudentsInBulkSchema>

export type BulkEnrollmentResult = BulkEnrollmentPlan & {
  dryRun: boolean
  movementType: BulkEnrollmentMovementType
  entryDate: string
  generateFees: boolean
  createdEnrollmentsCount: number
  createdFeesCount: number
}

function resolveAssignments(input: EnrollStudentsInBulkOutput): BulkEnrollmentAssignment[] {
  if (input.assignments && input.assignments.length > 0) {
    return input.assignments
  }
  if (input.classroomId && input.studentIds && input.studentIds.length > 0) {
    return input.studentIds.map((studentId) => ({ studentId, classroomId: input.classroomId! }))
  }
  return []
}

function parseEntryDate(raw: string | undefined): { iso: string; date: Date } {
  const iso = raw ?? new Date().toISOString().slice(0, 10)
  const date = new Date(`${iso}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) {
    throw new AppError({
      message: 'Date d’entrée invalide.',
      code: ERROR_CODES.BAD_REQUEST,
      reason: 'VALIDATION_FAILED',
      params: { detail: 'Date d’entrée invalide' },
    })
  }
  return { iso, date }
}

async function loadBulkEnrollmentContext(
  client: Prisma.TransactionClient | typeof prisma,
  schoolId: string,
  assignments: readonly BulkEnrollmentAssignment[],
) {
  const studentIds = [...new Set(assignments.map((a) => a.studentId))]
  const classroomIds = [...new Set(assignments.map((a) => a.classroomId))]

  const classrooms = await client.classroom.findMany({
    where: { schoolId, id: { in: classroomIds }, deletedAt: null },
    select: {
      id: true,
      name: true,
      academicYearId: true,
      gradeLevelId: true,
      seriesId: true,
      maxStudents: true,
      _count: { select: { enrollments: { where: CURRENT_ENROLLMENT } } },
    },
  })

  const targetYearIds = [...new Set(classrooms.map((c) => c.academicYearId))]

  const students = await client.student.findMany({
    where: { schoolId, id: { in: studentIds }, deletedAt: null },
    select: {
      id: true,
      matricule: true,
      status: true,
      user: { select: { firstName: true, lastName: true } },
      enrollments: {
        where: {
          ...CURRENT_ENROLLMENT,
          ...(targetYearIds.length > 0 ? { classroom: { academicYearId: { in: targetYearIds } } } : {}),
        },
        select: { classroom: { select: { academicYearId: true } } },
      },
    },
  })

  const studentsById = new Map<string, BulkEnrollmentStudentInfo>()
  for (const s of students) {
    const first = s.user.firstName ?? ''
    const last = s.user.lastName ?? ''
    studentsById.set(s.id, {
      id: s.id,
      matricule: s.matricule,
      studentName: `${last.toUpperCase()} ${first}`.trim(),
      status: s.status,
      activeAcademicYearIds: new Set(s.enrollments.map((e) => e.classroom.academicYearId)),
    })
  }

  const classroomsById = new Map<string, BulkEnrollmentClassroomInfo>()
  const feeStructuresByClassroom = new Map<string, { id: string; amount: Prisma.Decimal }[]>()

  for (const c of classrooms) {
    const applicable = await findApplicableFeeStructures(client as Prisma.TransactionClient, schoolId, {
      academicYearId: c.academicYearId,
      gradeLevelId: c.gradeLevelId,
      seriesId: c.seriesId,
    })
    feeStructuresByClassroom.set(c.id, applicable.map((fs) => ({ id: fs.id, amount: fs.amount })))
    classroomsById.set(c.id, {
      id: c.id,
      name: c.name,
      academicYearId: c.academicYearId,
      maxStudents: c.maxStudents,
      activeCount: c._count.enrollments,
      fees: applicable.map((fs) => ({ id: fs.id, name: fs.name, amount: Number(fs.amount) })),
    })
  }

  return { studentsById, classroomsById, feeStructuresByClassroom }
}

/**
 * Inscription en lot (classe unique ou affectations multi-classes).
 * - `dryRun: true` (défaut) : aperçu sans écriture (places restantes, refus, dépassement, frais).
 * - `dryRun: false` : UNE transaction atomique tout-ou-rien sous verrou de ligne (`FOR UPDATE`).
 */
export async function enrollStudentsInBulk(
  schoolId: string,
  input: EnrollStudentsInBulkOutput,
): Promise<BulkEnrollmentResult> {
  const assignments = resolveAssignments(input)
  if (assignments.length === 0) {
    throw new AppError({
      message: 'Aucun élève sélectionné pour l’inscription.',
      code: ERROR_CODES.BAD_REQUEST,
      reason: 'BULK_ENROLLMENT_EMPTY',
    })
  }
  if (assignments.length > MAX_BULK_ENROLLMENT_STUDENTS) {
    throw new AppError({
      message: `Maximum ${MAX_BULK_ENROLLMENT_STUDENTS} élèves par inscription en lot.`,
      code: ERROR_CODES.BAD_REQUEST,
      reason: 'BULK_ENROLLMENT_TOO_MANY',
      params: { count: assignments.length, max: MAX_BULK_ENROLLMENT_STUDENTS },
    })
  }

  const movementType = input.movementType as EnrollmentMovementType
  const isRepeater = input.isRepeater || movementType === 'REPEAT'
  const generateFees = input.generateFees
  const { iso: entryDateIso, date: entryDateObj } = parseEntryDate(input.entryDate)

  if (input.dryRun) {
    const { studentsById, classroomsById } = await loadBulkEnrollmentContext(prisma, schoolId, assignments)
    const plan = planBulkEnrollment(assignments, studentsById, classroomsById, { generateFees })
    return {
      ...plan,
      dryRun: true,
      movementType,
      entryDate: entryDateIso,
      generateFees,
      createdEnrollmentsCount: 0,
      createdFeesCount: 0,
    }
  }

  // Ordre déterministe pour les verrous FOR UPDATE (évite tout interblocage)
  const sortedClassroomIds = [...new Set(assignments.map((a) => a.classroomId))].sort()
  const sortedStudentIds = [...new Set(assignments.map((a) => a.studentId))].sort()

  const committed = await prisma.$transaction(async (tx) => {
    for (const classroomId of sortedClassroomIds) {
      await tx.$queryRaw`
        SELECT "id" FROM "Classroom"
        WHERE "id" = ${classroomId}::uuid AND "schoolId" = ${schoolId}::uuid AND "deletedAt" IS NULL
        FOR UPDATE`
    }
    for (const studentId of sortedStudentIds) {
      await tx.$queryRaw`
        SELECT "id" FROM "Student"
        WHERE "id" = ${studentId}::uuid AND "schoolId" = ${schoolId}::uuid AND "deletedAt" IS NULL
        FOR UPDATE`
    }

    const { studentsById, classroomsById, feeStructuresByClassroom } = await loadBulkEnrollmentContext(
      tx,
      schoolId,
      assignments,
    )
    const plan = planBulkEnrollment(assignments, studentsById, classroomsById, { generateFees })

    if (!plan.counts.canCommit) {
      throw new AppError({
        message: 'Certains élèves ne peuvent pas être inscrits : aucun changement effectué.',
        code: ERROR_CODES.CONFLICT,
        reason: 'BULK_ENROLLMENT_REFUSED',
        params: {
          refusedCount: plan.counts.refused,
          overflowCount: plan.counts.overflow,
        },
      })
    }

    let createdEnrollmentsCount = 0
    let createdFeesCount = 0

    for (const item of plan.items) {
      if (item.outcome !== 'ENROLL') continue
      const { enrollment } = await createEnrollmentInTx(tx, {
        schoolId,
        studentId: item.studentId,
        classroomId: item.classroomId,
        isRepeater,
        enrolledAt: entryDateObj,
        movementType,
      })
      createdEnrollmentsCount++

      if (generateFees) {
        const fees = feeStructuresByClassroom.get(item.classroomId) ?? []
        if (fees.length > 0) {
          const created = await createStudentFeesInTx(
            tx,
            fees.map((fs) => ({
              schoolId,
              enrollmentId: enrollment.id,
              feeStructureId: fs.id,
              amountDue: fs.amount,
            })),
          )
          createdFeesCount += created.length
        }
      }
    }

    return {
      plan,
      createdEnrollmentsCount,
      createdFeesCount,
      affectedClassroomIds: sortedClassroomIds,
    }
  })

  await afterCommit(async () => {
    await invalidateEvent('ENROLLMENT_CREATED', schoolId, {
      classroomIds: committed.affectedClassroomIds,
    })
    if (committed.createdFeesCount > 0) {
      await invalidateEvent('STUDENT_FEE_CREATED', schoolId)
    }
  })

  return {
    ...committed.plan,
    dryRun: false,
    movementType,
    entryDate: entryDateIso,
    generateFees,
    createdEnrollmentsCount: committed.createdEnrollmentsCount,
    createdFeesCount: committed.createdFeesCount,
  }
}
