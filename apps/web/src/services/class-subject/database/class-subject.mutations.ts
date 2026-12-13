import { prisma } from '@/lib/prisma'
import { invalidateEvent } from '@/cache/server/graph'
import { tryConstraint } from '@/utils/server/prisma'
import type { CreateClassSubjectOutput, UpdateClassSubjectOutput } from '../validation'

const classSubjectSelect = {
  id: true,
  classroomId: true,
  subjectId: true,
  teacherId: true,
  coefficient: true,
  hoursPerWeek: true,
} as const

export async function createClassSubject(data: CreateClassSubjectOutput & { schoolId: string }) {
  const classSubject = await tryConstraint(
    prisma.classSubject.create({ data, select: classSubjectSelect }),
  )

  await invalidateEvent('CLASS_SUBJECT_CREATED', data.schoolId)
  return classSubject
}

export async function updateClassSubject(classSubjectId: string, schoolId: string, data: UpdateClassSubjectOutput['data']) {
  const classSubject = await tryConstraint(
    prisma.classSubject.update({
      where: { id: classSubjectId, schoolId },
      data,
      select: classSubjectSelect,
    }),
  )

  await invalidateEvent('CLASS_SUBJECT_UPDATED', schoolId, classSubjectId)
  return classSubject
}

export async function deleteClassSubject(classSubjectId: string, schoolId: string) {
  await tryConstraint(
    prisma.classSubject.delete({ where: { id: classSubjectId, schoolId }, select: { id: true } }),
  )

  await invalidateEvent('CLASS_SUBJECT_DELETED', schoolId, classSubjectId)
  return { id: classSubjectId }
}
