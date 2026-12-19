import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { tryConstraint } from '@/utils/server/prisma'
import type { CreateFeeStructureOutput, UpdateFeeStructureDataOutput } from '../validation'

export async function createFeeStructure(data: CreateFeeStructureOutput & { schoolId: string }) {
  const record = await tryConstraint(
    prisma.feeStructure.create({ data, select: { id: true, name: true, amount: true } }),
  )

  await invalidateEvent('FEE_STRUCTURE_CREATED', data.schoolId)
  return { ...record, amount: Number(record.amount) }
}

export async function updateFeeStructure(
  feeStructureId: string,
  schoolId: string,
  data: UpdateFeeStructureDataOutput,
) {
  const record = await tryConstraint(
    prisma.feeStructure.update({
      where: { id: feeStructureId, schoolId, deletedAt: null },
      data,
      select: { id: true, name: true, amount: true },
    }),
  )

  await invalidateEvent('FEE_STRUCTURE_UPDATED', schoolId, feeStructureId)
  return { ...record, amount: Number(record.amount) }
}

export async function removeFeeStructure(feeStructureId: string, schoolId: string) {
  await tryConstraint(
    prisma.feeStructure.update({
      where: { id: feeStructureId, schoolId, deletedAt: null },
      data: { deletedAt: new Date() },
      select: { id: true },
    }),
  )

  await invalidateEvent('FEE_STRUCTURE_REMOVED', schoolId, feeStructureId)
  return { id: feeStructureId }
}
