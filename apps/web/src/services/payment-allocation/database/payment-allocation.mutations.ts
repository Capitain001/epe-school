import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import type { TransferPaymentAllocationDataOutput } from '../validation'

export type AllocationInsert = {
  schoolId: string
  paymentId: string
  studentFeeId: string
  installmentId?: string | null
  amount: number
}

/** Insertion transactionnelle d'imputations (dans la même transaction que `Payment`). */
export async function createPaymentAllocationsInTx(
  tx: Prisma.TransactionClient,
  items: AllocationInsert[],
) {
  return Promise.all(
    items.map((item) =>
      tryConstraint(
        tx.paymentAllocation.create({
          data: {
            schoolId: item.schoolId,
            paymentId: item.paymentId,
            studentFeeId: item.studentFeeId,
            installmentId: item.installmentId ?? null,
            amount: item.amount,
          },
          select: { id: true, studentFeeId: true, installmentId: true, amount: true },
        }),
      ),
    ),
  )
}

/**
 * Report de crédit / trop-perçu (décision D3) : déplace une imputation vers un autre `StudentFee`
 * sans jamais toucher au `Payment` ni à son reçu (invariant Σ imputations = montant conservé).
 */
export async function transferPaymentAllocation(
  allocationId: string,
  schoolId: string,
  data: TransferPaymentAllocationDataOutput,
) {
  const existing = await prisma.paymentAllocation.findFirst({
    where: { id: allocationId, schoolId },
    select: { id: true, studentFeeId: true, payment: { select: { canceledAt: true } } },
  })
  if (!existing) throw new AppError({ message: 'Imputation introuvable dans cette école', code: ERROR_CODES.NOT_FOUND })
  if (existing.payment.canceledAt) {
    throw new AppError({ message: 'Impossible de déplacer une imputation d’un paiement annulé', code: ERROR_CODES.CONFLICT })
  }

  const updated = await tryConstraint(
    prisma.paymentAllocation.update({
      where: { id: allocationId, schoolId },
      data: {
        studentFeeId: data.targetStudentFeeId,
        installmentId: data.targetInstallmentId ?? null,
      },
      select: { id: true, paymentId: true, studentFeeId: true, installmentId: true, amount: true },
    }),
  )

  await invalidateEvent('PAYMENT_ALLOCATION_TRANSFERRED', schoolId)
  return { ...updated, amount: Number(updated.amount), previousStudentFeeId: existing.studentFeeId }
}
