import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'

const gradingScaleSelect = {
  id: true,
  cycleId: true,
  name: true,
  maxScore: true,
  passMark: true,
  honors: true,
  cycle: { select: { id: true, name: true } },
} as const

export async function getGradingScales(schoolId: string) {
  'use cache'
  cacheTag(CACHE.GRADING_SCALE(schoolId))
  cacheLife(CACHE.GRADING_SCALE.life)

  return prisma.gradingScale.findMany({
    where: { schoolId },
    select: gradingScaleSelect,
    orderBy: [{ name: 'asc' }],
  })
}

/** Échelle applicable à un cycle (celle du cycle sinon celle par défaut `cycleId = null`). */
export async function findApplicableGradingScale(
  client: Prisma.TransactionClient | typeof prisma,
  schoolId: string,
  cycleId: string | null,
) {
  const scales = await client.gradingScale.findMany({
    where: { schoolId, OR: [{ cycleId: null }, ...(cycleId ? [{ cycleId }] : [])] },
    select: { id: true, cycleId: true, maxScore: true, passMark: true, honors: true },
  })
  return scales.find((s) => cycleId && s.cycleId === cycleId) ?? scales.find((s) => s.cycleId === null) ?? null
}
