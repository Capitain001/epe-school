import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import type { PaymentMethod, Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'

/** Création transactionnelle d'un `Payment` (suivi de ses `PaymentAllocation` dans la même tx). */
export async function createPaymentInTx(
  tx: Prisma.TransactionClient,
  data: {
    schoolId: string
    amount: number
    method: PaymentMethod
    reference?: string | null
    receiptNumber: string
    paidAt?: Date
    recordedById: string
    cashSessionId?: string | null
  },
) {
  return tryConstraint(
    tx.payment.create({
      data,
      select: { id: true, receiptNumber: true, amount: true, method: true, paidAt: true, cashSessionId: true },
    }),
  )
}

/** Annulation logique (décision D2 : un paiement n'est jamais supprimé). */
export async function cancelPayment(paymentId: string, schoolId: string, cancelReason: string) {
  const existing = await prisma.payment.findFirst({
    where: { id: paymentId, schoolId },
    select: { id: true, canceledAt: true },
  })
  if (!existing) throw new AppError({ message: 'Paiement introuvable dans cette école', code: ERROR_CODES.NOT_FOUND })
  if (existing.canceledAt) {
    throw new AppError({ message: 'Ce paiement est déjà annulé', code: ERROR_CODES.CONFLICT })
  }

  const record = await tryConstraint(
    prisma.payment.update({
      where: { id: paymentId, schoolId },
      data: { canceledAt: new Date(), cancelReason },
      select: { id: true, receiptNumber: true, canceledAt: true, cancelReason: true },
    }),
  )

  await invalidateEvent('PAYMENT_CANCELED', schoolId, paymentId)
  return record
}
