import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { isTeacherActive } from '@/services/teacher/server'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import type { CreateTeacherSubjectOutput } from '../validation'

const teacherSubjectSelect = {
  id: true,
  teacherId: true,
  subjectId: true,
} as const

export async function createTeacherSubject(data: CreateTeacherSubjectOutput & { schoolId: string }) {
  if (!(await isTeacherActive(data.teacherId, data.schoolId))) {
    throw new AppError({ message: 'Enseignant introuvable', code: ERROR_CODES.NOT_FOUND })
  }

  const record = await tryConstraint(
    prisma.teacherSubject.create({ data, select: teacherSubjectSelect }),
  )

  await invalidateEvent('TEACHER_SUBJECT_CREATED', data.schoolId)
  return record
}

export async function deleteTeacherSubject(teacherSubjectId: string, schoolId: string) {
  await tryConstraint(
    prisma.teacherSubject.delete({ where: { id: teacherSubjectId, schoolId }, select: { id: true } }),
  )

  await invalidateEvent('TEACHER_SUBJECT_DELETED', schoolId, teacherSubjectId)
  return { id: teacherSubjectId }
}
