import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'

const feeStructureSelect = {
  id: true,
  academicYearId: true,
  gradeLevelId: true,
  seriesId: true,
  name: true,
  amount: true,
  academicYear: { select: { id: true, name: true } },
  gradeLevel: { select: { id: true, name: true } },
  series: { select: { id: true, name: true } },
} as const

export async function getFeeStructures(schoolId: string, academicYearId?: string) {
  'use cache'
  cacheTag(CACHE.FEE_STRUCTURE(schoolId))
  cacheLife(CACHE.FEE_STRUCTURE.life)

  const rows = await prisma.feeStructure.findMany({
    where: { schoolId, deletedAt: null, ...(academicYearId ? { academicYearId } : {}) },
    select: feeStructureSelect,
    orderBy: [{ name: 'asc' }],
  })
  return rows.map((r) => ({ ...r, amount: Number(r.amount) }))
}

export async function findActiveFeeStructure(feeStructureId: string, schoolId: string) {
  return prisma.feeStructure.findFirst({
    where: { id: feeStructureId, schoolId, deletedAt: null },
    select: { id: true, name: true, amount: true },
  })
}

/** Structures tarifaires actives applicables à une classe (niveau/série ou commun école). */
export async function findApplicableFeeStructures(
  tx: Prisma.TransactionClient,
  schoolId: string,
  target: { academicYearId: string; gradeLevelId: string; seriesId: string | null },
) {
  return tx.feeStructure.findMany({
    where: {
      schoolId,
      academicYearId: target.academicYearId,
      deletedAt: null,
      AND: [
        { OR: [{ gradeLevelId: null }, { gradeLevelId: target.gradeLevelId }] },
        { OR: [{ seriesId: null }, ...(target.seriesId ? [{ seriesId: target.seriesId }] : [])] },
      ],
    },
    select: { id: true, name: true, amount: true },
  })
}
