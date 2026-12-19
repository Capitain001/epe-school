import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import type { NumberSequenceKind } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { remainingInRange } from '../policy'

const numberRangeSelect = {
  id: true,
  sequence: true,
  deviceId: true,
  fromValue: true,
  toValue: true,
  nextValue: true,
  issuedAt: true,
} as const

export async function getNumberRanges(schoolId: string, sequence?: NumberSequenceKind) {
  'use cache'
  cacheTag(CACHE.NUMBER_RANGE(schoolId))
  cacheLife(CACHE.NUMBER_RANGE.life)

  const rows = await prisma.numberRange.findMany({
    where: { schoolId, ...(sequence ? { sequence } : {}) },
    select: numberRangeSelect,
    orderBy: [{ sequence: 'asc' }, { fromValue: 'desc' }],
  })
  return rows.map((r) => ({ ...r, remaining: remainingInRange(r) }))
}
