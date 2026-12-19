import 'server-only'
import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import {
  findOpenCashSessionById,
  findOpenCashSessionForCashier,
} from '@/services/cash-session/server'
import { createPaymentAllocationsInTx } from '@/services/payment-allocation/server'
import { nextReceiptNumber, receiptPrefix, validatePaymentAllocations } from '@/services/payment/policy'
import { createPaymentInTx, getLastReceiptNumber } from '@/services/payment/server'
import type { RecordPaymentOutput } from '@/services/payment/validation'

const RECEIPT_ATTEMPTS = 5

/**
 * Encaissement atomique : crée `Payment` + toutes ses `PaymentAllocation` dans UNE transaction
 * (respecte le trigger différé `ctrg_payment_fully_allocated` au COMMIT).
 * Réessaie la génération du numéro de reçu en cas de concurrence (P2002).
 */
export async function recordPayment(
  schoolId: string,
  recordedById: string,
  input: RecordPaymentOutput,
) {
  const verdict = validatePaymentAllocations(input.amount, input.allocations)
  if (!verdict.ok) {
    throw new AppError({ message: verdict.reason, code: ERROR_CODES.BAD_REQUEST })
  }

  let resolvedCashSessionId: string | null = input.cashSessionId ?? null
  if (resolvedCashSessionId) {
    const openSession = await findOpenCashSessionById(resolvedCashSessionId, schoolId)
    if (!openSession) {
      throw new AppError({
        message: 'La session de caisse spécifiée est introuvable ou déjà clôturée.',
        code: ERROR_CODES.BAD_REQUEST,
      })
    }
  } else if (input.method === 'CASH') {
    const openSession = await findOpenCashSessionForCashier(schoolId, recordedById)
    resolvedCashSessionId = openSession?.id ?? null
  }

  const year = (input.paidAt ?? new Date()).getFullYear()

  for (let attempt = 1; ; attempt++) {
    // Lu AVANT la transaction : PGlite n'a qu'une connexion.
    const receiptNumber = nextReceiptNumber(year, await getLastReceiptNumber(schoolId, receiptPrefix(year)))
    try {
      const result = await prisma.$transaction(async (tx) => {
        const payment = await createPaymentInTx(tx, {
          schoolId,
          amount: input.amount,
          method: input.method,
          reference: input.reference ?? null,
          receiptNumber,
          paidAt: input.paidAt,
          recordedById,
          cashSessionId: resolvedCashSessionId,
        })
        const allocations = await createPaymentAllocationsInTx(
          tx,
          input.allocations.map((a) => ({
            schoolId,
            paymentId: payment.id,
            studentFeeId: a.studentFeeId,
            installmentId: a.installmentId ?? null,
            amount: a.amount,
          })),
        )
        return {
          ...payment,
          amount: Number(payment.amount),
          allocations: allocations.map((a) => ({ ...a, amount: Number(a.amount) })),
        }
      })

      await invalidateEvent('PAYMENT_RECORDED', schoolId)
      return result
    } catch (error) {
      const isConflict = error instanceof AppError && error.code === ERROR_CODES.CONFLICT
      if (!isConflict || attempt >= RECEIPT_ATTEMPTS) throw error
    }
  }
}
