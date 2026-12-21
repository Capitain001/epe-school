import type { EnrollmentMovementType } from '@/generated/prisma/client'
import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { AppError, afterCommit } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import { CURRENT_ENROLLMENT } from '../scope'
import { checkChange, checkCreate, ENROLLMENT_REFUSAL_CODE, ENROLLMENT_REFUSAL_MESSAGE, type EnrollmentRefusal } from '../policy'
import type { CreateEnrollmentOutput } from '../validation'

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0]

const enrollmentSelect = { id: true, studentId: true, classroomId: true, status: true, enrolledAt: true } as const

const NOT_FOUND_REASON = { Élève: 'STUDENT_NOT_FOUND', Classe: 'CLASSROOM_NOT_FOUND', 'Inscription en cours': 'ENROLLMENT_NOT_FOUND' } as const
const notFound = (what: keyof typeof NOT_FOUND_REASON) =>
  new AppError({ message: `${what} introuvable dans cette école.`, code: ERROR_CODES.NOT_FOUND, reason: NOT_FOUND_REASON[what] })
const refused = (reason: EnrollmentRefusal, maxStudents?: number | null) =>
  new AppError({
    message: ENROLLMENT_REFUSAL_MESSAGE[reason],
    code: ERROR_CODES.CONFLICT,
    reason: ENROLLMENT_REFUSAL_CODE[reason],
    // L'effectif max aide à écrire « la classe accepte N élèves » ; absent, la phrase reste correcte sans le chiffre.
    ...(reason === 'CLASSROOM_FULL' && maxStudents != null ? { params: { maxStudents } } : {}),
  })

// Gardes applicatives : verrou de ligne pour que deux admissions simultanées se suivent
// (une seule inscription ACTIVE par élève et par année, effectif max respecté).
async function lockStudent(tx: Tx, schoolId: string, studentId: string) {
  const rows = await tx.$queryRaw<{ status: 'ACTIVE' | 'TRANSFERRED' | 'ALUMNI' }[]>`
    SELECT "status" FROM "Student"
    WHERE "id" = ${studentId}::uuid AND "schoolId" = ${schoolId}::uuid AND "deletedAt" IS NULL
    FOR UPDATE`
  if (!rows[0]) throw notFound('Élève')
  return rows[0]
}

async function lockClassroom(tx: Tx, schoolId: string, classroomId: string) {
  const rows = await tx.$queryRaw<{ academicYearId: string; maxStudents: number | null }[]>`
    SELECT "academicYearId", "maxStudents" FROM "Classroom"
    WHERE "id" = ${classroomId}::uuid AND "schoolId" = ${schoolId}::uuid AND "deletedAt" IS NULL
    FOR UPDATE`
  if (!rows[0]) throw notFound('Classe')
  const activeCount = await tx.enrollment.count({ where: { schoolId, classroomId, ...CURRENT_ENROLLMENT } })
  return { ...rows[0], activeCount }
}

export async function createEnrollment(data: CreateEnrollmentOutput & { schoolId: string }) {
  const { schoolId, studentId, classroomId } = data

  const enrollment = await tryConstraint(
    prisma.$transaction(async (tx) => {
      const student = await lockStudent(tx, schoolId, studentId)
      const classroom = await lockClassroom(tx, schoolId, classroomId)
      const hasActiveInYear =
        (await tx.enrollment.count({
          where: { schoolId, studentId, ...CURRENT_ENROLLMENT, classroom: { academicYearId: classroom.academicYearId } },
        })) > 0

      const verdict = checkCreate({
        studentStatus: student.status,
        hasActiveInYear,
        target: { maxStudents: classroom.maxStudents, activeCount: classroom.activeCount },
      })
      if (!verdict.ok) throw refused(verdict.reason, classroom.maxStudents)

      // Ids parents en scalaires + schoolId (FK composites) — jamais de connect.
      return tx.enrollment.create({ data, select: enrollmentSelect })
    }),
  )

  await afterCommit(() => invalidateEvent('ENROLLMENT_CREATED', schoolId, { enrollmentId: enrollment.id, studentId, classroomIds: [classroomId] }))
  return enrollment
}

/** Changement de classe : clôture l'inscription courante (TRANSFERRED + leftAt) et en crée une nouvelle. */
export async function changeEnrollmentClass(enrollmentId: string, schoolId: string, classroomId: string) {
  const result = await tryConstraint(
    prisma.$transaction(async (tx) => {
      const current = await tx.enrollment.findFirst({
        where: { id: enrollmentId, schoolId, ...CURRENT_ENROLLMENT },
        select: { studentId: true, isRepeater: true, classroomId: true, classroom: { select: { academicYearId: true } } },
      })
      if (!current) throw notFound('Inscription en cours')

      await lockStudent(tx, schoolId, current.studentId)
      const target = await lockClassroom(tx, schoolId, classroomId)

      const verdict = checkChange({
        current: { classroomId: current.classroomId, academicYearId: current.classroom.academicYearId },
        target: { classroomId, academicYearId: target.academicYearId, maxStudents: target.maxStudents, activeCount: target.activeCount },
      })
      if (!verdict.ok) throw refused(verdict.reason, target.maxStudents)

      const now = new Date()
      await tx.enrollment.update({
        where: { id: enrollmentId, schoolId },
        data: { status: 'TRANSFERRED', leftAt: now },
        select: { id: true },
      })
      const created = await tx.enrollment.create({
        data: { schoolId, studentId: current.studentId, classroomId, isRepeater: current.isRepeater, enrolledAt: now },
        select: enrollmentSelect,
      })
      return { created, studentId: current.studentId, previousClassroomId: current.classroomId }
    }),
  )

  await afterCommit(() => invalidateEvent('ENROLLMENT_CLASS_CHANGED', schoolId, {
    enrollmentId,
    studentId: result.studentId,
    classroomIds: [result.previousClassroomId, classroomId],
  }))
  return result.created
}

/** Retrait logique : `leftAt` ferme l'inscription, la ligne reste dans l'historique (notes, présences, frais). */
export async function withdrawEnrollment(enrollmentId: string, schoolId: string) {
  const enrollment = await tryConstraint(
    prisma.enrollment.update({
      where: { id: enrollmentId, schoolId, ...CURRENT_ENROLLMENT },
      data: { status: 'WITHDRAWN', leftAt: new Date() },
      select: { id: true, studentId: true, classroomId: true },
    }),
  )

  await afterCommit(() => invalidateEvent('ENROLLMENT_WITHDRAWN', schoolId, {
    enrollmentId,
    studentId: enrollment.studentId,
    classroomIds: [enrollment.classroomId],
  }))
  return enrollment
}

/**
 * Création d'inscription dans une transaction externe (ex. admission d'un candidat).
 * Vérifie l'effectif max sous verrou de ligne. L'appelant invalide le cache après le commit.
 */
export async function createEnrollmentInTx(
  tx: Tx,
  data: {
    schoolId: string
    studentId: string
    classroomId: string
    isRepeater?: boolean
    enrolledAt?: Date
    movementType?: EnrollmentMovementType
  },
) {
  const classroom = await lockClassroom(tx, data.schoolId, data.classroomId)
  const verdict = checkCreate({
    studentStatus: 'ACTIVE',
    hasActiveInYear: false,
    target: { maxStudents: classroom.maxStudents, activeCount: classroom.activeCount },
  })
  if (!verdict.ok) throw refused(verdict.reason, classroom.maxStudents)

  const enrollment = await tryConstraint(tx.enrollment.create({ data, select: enrollmentSelect }))
  return { enrollment, academicYearId: classroom.academicYearId }
}

/**
 * Clôture toutes les inscriptions actives d'un élève lors de sa sortie (`StudentExit`).
 * L'appelant invalide le cache après le commit.
 */
export async function closeActiveEnrollmentsInTx(
  tx: Tx,
  schoolId: string,
  studentId: string,
  status: 'COMPLETED' | 'TRANSFERRED' | 'WITHDRAWN',
  leftAt: Date,
) {
  const active = await tx.enrollment.findMany({
    where: { schoolId, studentId, ...CURRENT_ENROLLMENT },
    select: { id: true, classroomId: true },
  })
  if (active.length === 0) return []

  await tx.enrollment.updateMany({
    where: { id: { in: active.map((e) => e.id) }, schoolId },
    data: { status, leftAt },
  })
  return active
}
