// Règles pures de caisse (testables sans DB).

function toCents(amount: number): number {
  return Math.round(amount * 100)
}

function fromCents(cents: number): number {
  return Math.round(cents) / 100
}

export interface CashSessionPaymentInput {
  amount: number
  method: string
  isCanceled: boolean
}

export interface CashClosureResult {
  cashReceiptsTotal: number
  theoreticalBalance: number
  actualBalance: number
  difference: number
}

/**
 * Calcule le solde théorique et l'écart de clôture en centimes entiers.
 * Seuls les paiements `CASH` non annulés (`isCanceled === false`) entrent dans le calcul.
 * `difference = actualBalance - theoreticalBalance` (positif = excédent, négatif = manquant).
 */
export function computeCashClosure(
  initialBalance: number,
  payments: readonly CashSessionPaymentInput[],
  actualBalance: number,
): CashClosureResult {
  const initialCents = toCents(initialBalance)
  const receiptsCents = payments.reduce((acc, p) => {
    if (p.isCanceled || p.method !== 'CASH') return acc
    return acc + toCents(p.amount)
  }, 0)
  const theoreticalCents = initialCents + receiptsCents
  const actualCents = toCents(actualBalance)
  const diffCents = actualCents - theoreticalCents

  return {
    cashReceiptsTotal: fromCents(receiptsCents),
    theoreticalBalance: fromCents(theoreticalCents),
    actualBalance: fromCents(actualCents),
    difference: fromCents(diffCents),
  }
}
