import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const sanctionSelect = {
  id: true,
  incidentId: true,
  type: true,
  startDate: true,
  endDate: true,
  note: true,
  notifiedGuardianAt: true,
  createdAt: true,
} as const

export async function getDisciplineSanctions(schoolId: string, incidentId?: string) {
  'use cache'
  cacheTag(CACHE.DISCIPLINE_SANCTION(schoolId))
  cacheLife(CACHE.DISCIPLINE_SANCTION.life)

  return prisma.disciplineSanction.findMany({
    where: { schoolId, ...(incidentId ? { incidentId } : {}), incident: { deletedAt: null } },
    select: sanctionSelect,
    orderBy: [{ createdAt: 'desc' }],
  })
}
