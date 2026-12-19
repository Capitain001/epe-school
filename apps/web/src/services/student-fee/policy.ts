// Règles pures de calcul de solde et d'échéancier (testables sans DB).

export function toCents(amount: number): number {
  return Math.round(amount * 100)
}

/**
 * Solde restant = `amountDue - discount - paidAmount`.
 * Peut être négatif : trop-perçu = crédit/avance (décision D3).
 */
export function computeFeeBalance(amountDue: number, discount: number, paidAmount: number): number {
  return Math.round((amountDue - discount - paidAmount) * 100) / 100
}

/** Vérifie que Σ échéances === amountDue - discount (en centimes, exact). */
export function validateInstallmentsTotal(
  netDue: number,
  installments: readonly { amount: number }[],
): { ok: true } | { ok: false; reason: string } {
  if (installments.length === 0) {
    return { ok: false, reason: 'Au moins une échéance est requise.' }
  }
  for (const inst of installments) {
    if (inst.amount <= 0) {
      return { ok: false, reason: 'Chaque échéance doit avoir un montant strictement positif.' }
    }
  }
  const sumCents = installments.reduce((acc, i) => acc + toCents(i.amount), 0)
  const dueCents = toCents(netDue)
  if (sumCents !== dueCents) {
    return {
      ok: false,
      reason: `La somme des échéances (${(sumCents / 100).toFixed(2)}) doit être égale au net à payer (${(dueCents / 100).toFixed(2)}).`,
    }
  }
  return { ok: true }
}
