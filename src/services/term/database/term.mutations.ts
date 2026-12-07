import { prisma } from '@/lib/prisma'
import { invalidateEvent } from '@/cache/server/graph'
import { tryConstraint } from '@/utils/server/prisma'
import type { CreateTermOutput, UpdateTermOutput } from '../validation'

const termSelect = {
  id: true,
  academicYearId: true,
  name: true,
  order: true,
  startDate: true,
  endDate: true,
} as const

export async function createTerm(data: CreateTermOutput & { schoolId: string }) {
  const term = await tryConstraint(
    prisma.term.create({ data, select: termSelect }),
  )

  await invalidateEvent('TERM_CREATED', data.schoolId)
  return term
}

export async function updateTerm(termId: string, schoolId: string, data: UpdateTermOutput['data']) {
  const term = await tryConstraint(
    prisma.term.update({
      where: { id: termId, schoolId },
      data,
      select: termSelect,
    }),
  )

  await invalidateEvent('TERM_UPDATED', schoolId, termId)
  return term
}

export async function deleteTerm(termId: string, schoolId: string) {
  await tryConstraint(
    prisma.term.delete({ where: { id: termId, schoolId }, select: { id: true } }),
  )

  await invalidateEvent('TERM_DELETED', schoolId, termId)
  return { id: termId }
}
