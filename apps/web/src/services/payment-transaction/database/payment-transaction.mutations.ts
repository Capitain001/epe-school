import { invalidateEvent } from '@/cache/server/graph'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { tryConstraint } from '@/utils/server/prisma'
import type { RecordPaymentTransactionOutput } from '../validation'

/**
 * Enregistrement idempotent sur `(schoolId, provider, providerRef)` :
 * si la transaction opérateur existe déjà, la renvoie sans créer de doublon.
 */
export async function recordPaymentTransaction(data: RecordPaymentTransactionOutput & { schoolId: string }) {
  const existing = await prisma.paymentTransaction.findUnique({
    where: {
      schoolId_provider_providerRef: {
        schoolId: data.schoolId,
        provider: data.provider,
        providerRef: data.providerRef,
      },
    },
    select: { id: true, status: true, amount: true, matchedPaymentId: true },
  })
  if (existing) {
    return { ...existing, amount: Number(existing.amount), duplicate: true }
  }

  const created = await tryConstraint(
    prisma.paymentTransaction.create({
      data: {
        schoolId: data.schoolId,
        provider: data.provider,
        providerRef: data.providerRef,
        amount: data.amount,
        payerPhone: data.payerPhone ?? null,
        receivedAt: data.receivedAt ?? new Date(),
        ...(data.rawPayload !== undefined ? { rawPayload: data.rawPayload } : {}),
      },
      select: { id: true, status: true, amount: true, matchedPaymentId: true },
    }),
  )

  await invalidateEvent('PAYMENT_TRANSACTION_RECORDED', data.schoolId)
  return { ...created, amount: Number(created.amount), duplicate: false }
}

/** Marque une transaction comme rapprochée (`MATCHED`) dans la transaction de création du `Payment`. */
export async function markTransactionMatchedInTx(
  tx: Prisma.TransactionClient,
  transactionId: string,
  schoolId: string,
  paymentId: string,
) {
  return tryConstraint(
    tx.paymentTransaction.update({
      where: { id: transactionId, schoolId },
      data: { status: 'MATCHED', matchedPaymentId: paymentId },
      select: { id: true, status: true, matchedPaymentId: true },
    }),
  )
}

/**
 * Purge R4 : vide `rawPayload` des transactions rapprochées ou remboursées plus vieilles que `cutoffDate`.
 * La ligne elle-même (`providerRef`, montant, statut) est conservée : c'est de l'historique de paiement.
 */
export async function purgeOldTransactionPayloads(cutoffDate: Date) {
  const result = await prisma.paymentTransaction.updateMany({
    where: {
      status: { in: ['MATCHED', 'REFUNDED'] },
      updatedAt: { lt: cutoffDate },
      rawPayload: { not: Prisma.DbNull },
    },
    data: { rawPayload: Prisma.DbNull },
  })
  return result.count
}
