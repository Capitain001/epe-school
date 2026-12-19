import 'server-only'
import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { createPaymentAllocationsInTx } from '@/services/payment-allocation/server'
import { nextReceiptNumber, receiptPrefix, validatePaymentAllocations } from '@/services/payment/policy'
import { createPaymentInTx, getLastReceiptNumber } from '@/services/payment/server'
import {
  findPaymentTransactionForReconcile,
  markTransactionMatchedInTx,
} from '@/services/payment-transaction/server'
import type { ReconcilePaymentTransactionDataOutput } from '@/services/payment-transaction/validation'

const RECEIPT_ATTEMPTS = 5

/**
 * Rapprochement manuel d'une `PaymentTransaction` (RECEIVED / UNMATCHED) :
 * en UNE transaction, crée le `Payment` (`MOBILE_MONEY`) + ses `PaymentAllocation`
 * (Σ = `transaction.amount`) et passe la transaction à `MATCHED` + `matchedPaymentId`.
 */
export async function reconcilePaymentTransaction(
  transactionId: string,
  schoolId: string,
  recordedById: string,
  input: ReconcilePaymentTransactionDataOutput,
) {
  const txRow = await findPaymentTransactionForReconcile(prisma, transactionId, schoolId)
  if (!txRow) {
    throw new AppError({ message: 'Transaction opérateur introuvable', code: ERROR_CODES.NOT_FOUND })
  }
  if (txRow.status !== 'RECEIVED' && txRow.status !== 'UNMATCHED') {
    throw new AppError({ message: 'Cette transaction a déjà été rapprochée ou remboursée', code: ERROR_CODES.CONFLICT })
  }

  const verdict = validatePaymentAllocations(txRow.amount, input.allocations)
  if (!verdict.ok) {
    throw new AppError({ message: verdict.reason, code: ERROR_CODES.BAD_REQUEST })
  }

  const year = txRow.receivedAt.getFullYear()

  for (let attempt = 1; ; attempt++) {
    const receiptNumber = nextReceiptNumber(year, await getLastReceiptNumber(schoolId, receiptPrefix(year)))
    try {
      const result = await prisma.$transaction(async (tx) => {
        const fresh = await findPaymentTransactionForReconcile(tx, transactionId, schoolId)
        if (!fresh || (fresh.status !== 'RECEIVED' && fresh.status !== 'UNMATCHED')) {
          throw new AppError({ message: 'Cette transaction a déjà été rapprochée ou remboursée', code: ERROR_CODES.CONFLICT })
        }

        const payment = await createPaymentInTx(tx, {
          schoolId,
          amount: fresh.amount,
          method: 'MOBILE_MONEY',
          reference: `${fresh.provider}:${fresh.providerRef}`,
          receiptNumber,
          paidAt: fresh.receivedAt,
          recordedById,
        })
        await createPaymentAllocationsInTx(
          tx,
          input.allocations.map((a) => ({
            schoolId,
            paymentId: payment.id,
            studentFeeId: a.studentFeeId,
            installmentId: a.installmentId ?? null,
            amount: a.amount,
          })),
        )
        const matched = await markTransactionMatchedInTx(tx, transactionId, schoolId, payment.id)
        return { transaction: matched, paymentId: payment.id, receiptNumber: payment.receiptNumber }
      })

      await invalidateEvent('PAYMENT_TRANSACTION_RECONCILED', schoolId, transactionId)
      return result
    } catch (error) {
      const isConflict = error instanceof AppError && error.code === ERROR_CODES.CONFLICT
      if (!isConflict || attempt >= RECEIPT_ATTEMPTS) throw error
    }
  }
}
