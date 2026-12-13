import { prisma } from '@/lib/prisma'
import { invalidateEvent } from '@/cache/server/graph'
import { tryConstraint } from '@/utils/server/prisma'
import type { CreateSubjectOutput, UpdateSubjectOutput } from '../validation'

const subjectSelect = {
  id: true,
  name: true,
  code: true,
  isOptional: true,
} as const

export async function createSubject(data: CreateSubjectOutput & { schoolId: string }) {
  const subject = await tryConstraint(
    prisma.subject.create({ data, select: subjectSelect }),
  )

  await invalidateEvent('SUBJECT_CREATED', data.schoolId)
  return subject
}

export async function updateSubject(subjectId: string, schoolId: string, data: UpdateSubjectOutput['data']) {
  const subject = await tryConstraint(
    prisma.subject.update({
      where: { id: subjectId, schoolId },
      data,
      select: subjectSelect,
    }),
  )

  await invalidateEvent('SUBJECT_UPDATED', schoolId, subjectId)
  return subject
}

export async function deleteSubject(subjectId: string, schoolId: string) {
  await tryConstraint(
    prisma.subject.delete({ where: { id: subjectId, schoolId }, select: { id: true } }),
  )

  await invalidateEvent('SUBJECT_DELETED', schoolId, subjectId)
  return { id: subjectId }
}
