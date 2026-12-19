import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { computeEffectiveDiscount } from '@/services/discount-policy/policy'
import { findActiveDiscountPolicy } from '@/services/discount-policy/server'
import { findActiveFeeStructure } from '@/services/fee-structure/server'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import type { ApplyStudentFeeDiscountDataOutput, CreateStudentFeeOutput } from '../validation'

/** Crée les frais dus d'une inscription dans une transaction externe (admission). */
export async function createStudentFeesInTx(
  tx: Prisma.TransactionClient,
  items: { schoolId: string; enrollmentId: string; feeStructureId: string; amountDue: Prisma.Decimal }[],
) {
  if (items.length === 0) return []
  return Promise.all(
    items.map((item) =>
      tryConstraint(
        tx.studentFee.create({
          data: item,
          select: { id: true, feeStructureId: true, amountDue: true },
        }),
      ),
    ),
  )
}

export async function createStudentFee(data: CreateStudentFeeOutput & { schoolId: string }) {
  const structure = await findActiveFeeStructure(data.feeStructureId, data.schoolId)
  if (!structure) {
    throw new AppError({ message: 'Structure tarifaire introuvable', code: ERROR_CODES.NOT_FOUND })
  }

  const record = await tryConstraint(
    prisma.studentFee.create({
      data: {
        schoolId: data.schoolId,
        enrollmentId: data.enrollmentId,
        feeStructureId: data.feeStructureId,
        amountDue: data.amountDue ?? structure.amount,
      },
      select: { id: true, amountDue: true, discount: true },
    }),
  )

  await invalidateEvent('STUDENT_FEE_CREATED', data.schoolId)
  return { ...record, amountDue: Number(record.amountDue), discount: Number(record.discount) }
}

export async function applyStudentFeeDiscount(
  studentFeeId: string,
  schoolId: string,
  data: ApplyStudentFeeDiscountDataOutput,
) {
  const current = await prisma.studentFee.findFirst({
    where: { id: studentFeeId, schoolId },
    select: { id: true, amountDue: true },
  })
  if (!current) throw new AppError({ message: 'Frais élève introuvable', code: ERROR_CODES.NOT_FOUND })

  const amountDue = Number(current.amountDue)
  let effectiveDiscount: number
  let discountPolicyId: string | null = null

  if (data.discountPolicyId) {
    const policy = await findActiveDiscountPolicy(data.discountPolicyId, schoolId)
    if (!policy) throw new AppError({ message: 'Politique de remise introuvable', code: ERROR_CODES.NOT_FOUND })
    effectiveDiscount = computeEffectiveDiscount(amountDue, policy)
    discountPolicyId = policy.id
  } else if (data.discount !== undefined) {
    if (data.discount > amountDue) {
      throw new AppError({ message: 'La remise ne peut pas dépasser le montant dû', code: ERROR_CODES.BAD_REQUEST })
    }
    effectiveDiscount = data.discount
  } else {
    throw new AppError({ message: 'Indiquez une politique de remise ou un montant', code: ERROR_CODES.BAD_REQUEST })
  }

  const record = await tryConstraint(
    prisma.studentFee.update({
      where: { id: studentFeeId, schoolId },
      data: {
        discount: effectiveDiscount,
        discountPolicyId,
        ...(data.discountReason !== undefined ? { discountReason: data.discountReason } : {}),
      },
      select: { id: true, amountDue: true, discount: true, discountPolicyId: true },
    }),
  )

  await invalidateEvent('STUDENT_FEE_UPDATED', schoolId, studentFeeId)
  return { ...record, amountDue: Number(record.amountDue), discount: Number(record.discount) }
}
