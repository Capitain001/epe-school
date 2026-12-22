import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { flattenStudentIdentity } from '@/services/student/policy'
import { CURRENT_ENROLLMENT } from '../scope'

const enrollmentSelect = {
  id: true,
  studentId: true,
  classroomId: true,
  status: true,
  isRepeater: true,
  enrolledAt: true,
  leftAt: true,
  student: { select: { id: true, matricule: true, user: { select: { firstName: true, lastName: true } } } },
  classroom: { select: { id: true, name: true, academicYearId: true } },
} as const

/** Inscriptions de l'école, filtrables par classe. Historique inclus (sorties comprises) : filtrer sur `leftAt` pour le courant. */
export async function getEnrollments(schoolId: string, classroomId?: string) {
  'use cache'
  cacheTag(CACHE.ENROLLMENT(schoolId))
  cacheLife(CACHE.ENROLLMENT.life)

  const rows = await prisma.enrollment.findMany({
    where: { schoolId, deletedAt: null, ...(classroomId ? { classroomId } : {}) },
    select: enrollmentSelect,
    orderBy: [{ enrolledAt: 'desc' }],
  })
  return rows.map((row) => ({ ...row, student: flattenStudentIdentity(row.student) }))
}

export async function getEnrollment(enrollmentId: string, schoolId: string) {
  'use cache'
  cacheTag(CACHE.ENROLLMENT(schoolId, enrollmentId))
  cacheLife(CACHE.ENROLLMENT.life)

  const row = await prisma.enrollment.findFirst({
    where: { id: enrollmentId, schoolId, deletedAt: null },
    select: enrollmentSelect,
  })
  return row ? { ...row, student: flattenStudentIdentity(row.student) } : null
}

/** Historique complet des inscriptions d'un élève (courante + passées), trié de la plus récente à la plus ancienne. */
export async function getStudentEnrollments(schoolId: string, studentId: string) {
  'use cache'
  cacheTag(CACHE.ENROLLMENT(schoolId))
  cacheTag(CACHE.STUDENT(schoolId, studentId))
  cacheLife(CACHE.ENROLLMENT.life)

  return prisma.enrollment.findMany({
    where: { schoolId, studentId, deletedAt: null },
    select: {
      id: true,
      status: true,
      movementType: true,
      isRepeater: true,
      enrolledAt: true,
      leftAt: true,
      finalDecision: true,
      classroom: {
        select: {
          id: true,
          name: true,
          academicYear: { select: { id: true, name: true, isCurrent: true } },
          gradeLevel: { select: { id: true, name: true } },
          series: { select: { name: true } },
        },
      },
    },
    orderBy: [{ enrolledAt: 'desc' }, { createdAt: 'desc' }],
  })
}

// ── Lectures du moteur d'appel (inchangées) ──

export async function getEnrollmentForAttendance(schoolId: string, enrollmentId: string) {
  return prisma.enrollment.findFirst({
    where: { id: enrollmentId, schoolId, deletedAt: null },
    select: { classroomId: true, enrolledAt: true, leftAt: true },
  })
}

export async function findEnrollmentForGradingInTx(
  tx: Prisma.TransactionClient,
  enrollmentId: string,
  schoolId: string,
) {
  return tx.enrollment.findFirst({
    where: { id: enrollmentId, schoolId, deletedAt: null },
    select: { id: true, classroomId: true },
  })
}

/** Lecture non cachée d'une inscription pour la génération d'un bulletin (T3 snapshot v2). */
export async function findEnrollmentForReport(
  client: Prisma.TransactionClient | typeof prisma,
  enrollmentId: string,
  schoolId: string,
) {
  return client.enrollment.findFirst({
    where: { id: enrollmentId, schoolId, deletedAt: null },
    select: {
      id: true,
      classroomId: true,
      student: {
        select: {
          id: true,
          matricule: true,
          user: { select: { firstName: true, lastName: true, sex: true, dateOfBirth: true, birthPlace: true } },
        },
      },
      classroom: {
        select: {
          id: true,
          name: true,
          academicYearId: true,
          academicYear: { select: { id: true, name: true, startDate: true, endDate: true } },
          gradeLevel: { select: { id: true, name: true, cycleId: true } },
          series: { select: { name: true } },
          mainTeacher: { select: { user: { select: { firstName: true, lastName: true } } } },
          classSubjects: {
            select: { subjectId: true, coefficient: true, subject: { select: { id: true, name: true, code: true } } },
          },
        },
      },
    },
  })
}

/** Identifiants des inscriptions actives d'une classe (calcul du rang et des stats de classe, T3). */
export async function getClassroomEnrollmentIdsForReport(schoolId: string, classroomId: string) {
  const rows = await prisma.enrollment.findMany({
    where: { schoolId, classroomId, ...CURRENT_ENROLLMENT },
    select: { id: true },
  })
  return rows.map((row) => row.id)
}

export async function getActiveEnrollmentsByClassrooms(schoolId: string, classroomIds: string[]) {
  const rows = await prisma.enrollment.findMany({
    where: { schoolId, classroomId: { in: classroomIds }, ...CURRENT_ENROLLMENT },
    select: {
      id: true, classroomId: true,
      student: { select: { matricule: true, user: { select: { firstName: true, lastName: true } } } },
    },
  })
  return rows.map((row) => ({ ...row, student: flattenStudentIdentity(row.student) }))
}
