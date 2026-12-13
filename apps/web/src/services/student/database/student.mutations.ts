import { ERROR_CODES } from '@/config'
import { prisma } from '@/lib/prisma'
import { invalidateEvent } from '@/cache/server/graph'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import { matriculePrefix, nextMatricule } from '../policy'
import type { CreateStudentOutput, UpdateStudentDataOutput } from '../validation'
import { getLastMatricule } from './student.queries'

const studentSelect = {
  id: true,
  matricule: true,
  firstName: true,
  lastName: true,
  sex: true,
  dateOfBirth: true,
  birthPlace: true,
  status: true,
} as const

const MATRICULE_ATTEMPTS = 5

// Le matricule est généré ici, jamais saisi. Deux admissions simultanées peuvent viser la même
// séquence : l'unicité (schoolId, matricule) tranche, on relit le dernier matricule et on réessaie.
export async function createStudent(data: CreateStudentOutput & { schoolId: string }) {
  const year = new Date().getFullYear()

  for (let attempt = 1; ; attempt++) {
    const matricule = nextMatricule(year, await getLastMatricule(data.schoolId, matriculePrefix(year)))
    try {
      const student = await tryConstraint(prisma.student.create({ data: { ...data, matricule }, select: studentSelect }))
      await invalidateEvent('STUDENT_CREATED', data.schoolId)
      return student
    } catch (error) {
      const isConflict = error instanceof AppError && error.code === ERROR_CODES.CONFLICT
      if (!isConflict || attempt >= MATRICULE_ATTEMPTS) throw error
    }
  }
}

export async function updateStudent(studentId: string, schoolId: string, data: UpdateStudentDataOutput) {
  const student = await tryConstraint(
    prisma.student.update({
      where: { id: studentId, schoolId, deletedAt: null },
      data,
      select: studentSelect,
    }),
  )

  await invalidateEvent('STUDENT_UPDATED', schoolId, studentId)
  return student
}

export async function removeStudent(studentId: string, schoolId: string) {
  await tryConstraint(
    prisma.student.update({
      where: { id: studentId, schoolId, deletedAt: null },
      data: { deletedAt: new Date() },
      select: { id: true },
    }),
  )

  await invalidateEvent('STUDENT_REMOVED', schoolId, studentId)
  return { id: studentId }
}
