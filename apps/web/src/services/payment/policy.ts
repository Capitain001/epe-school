// Règles pures d'encaissement et de numérotation de reçus (testables sans DB).

function toCents(amount: number): number {
  return Math.round(amount * 100)
}

export function receiptPrefix(year: number): string {
  return `REC-${year}-`
}

/** Génère le numéro de reçu suivant (`REC-2026-00001`). */
export function nextReceiptNumber(year: number, lastReceipt: string | null): string {
  const prefix = receiptPrefix(year)
  if (!lastReceipt || !lastReceipt.startsWith(prefix)) return `${prefix}00001`
  const seq = Number.parseInt(lastReceipt.slice(prefix.length), 10)
  const next = Number.isFinite(seq) && seq > 0 ? seq + 1 : 1
  return `${prefix}${String(next).padStart(5, '0')}`
}

/**
 * Invariant `55_finance.sql` (vérifié aussi en applicatif avant transaction) :
 * montant > 0, au moins 1 imputation > 0, et Σ imputations === montant du paiement.
 */
export function validatePaymentAllocations(
  amount: number,
  allocations: readonly { amount: number }[],
): { ok: true } | { ok: false; reason: string } {
  if (amount <= 0) return { ok: false, reason: 'Le montant du paiement doit être strictement positif.' }
  if (allocations.length === 0) {
    return { ok: false, reason: 'Au moins une imputation sur un frais élève est requise.' }
  }
  for (const alloc of allocations) {
    if (alloc.amount <= 0) {
      return { ok: false, reason: 'Chaque imputation doit avoir un montant strictement positif.' }
    }
  }
  const sumCents = allocations.reduce((acc, a) => acc + toCents(a.amount), 0)
  const amountCents = toCents(amount)
  if (sumCents !== amountCents) {
    return {
      ok: false,
      reason: `La somme des imputations (${(sumCents / 100).toFixed(2)}) doit égaler le montant du paiement (${(amountCents / 100).toFixed(2)}).`,
    }
  }
  return { ok: true }
}
