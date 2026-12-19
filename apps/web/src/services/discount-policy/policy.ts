// Règles pures pour les politiques de remise (testables sans base de données).

export type DiscountKindValue = 'PERCENT' | 'FIXED'

export function validateDiscountPolicy(input: {
  kind: DiscountKindValue
  value: number
}): { ok: true } | { ok: false; reason: string } {
  if (Number.isNaN(input.value) || input.value < 0) {
    return { ok: false, reason: 'La valeur de la remise doit être positive ou nulle.' }
  }
  if (input.kind === 'PERCENT' && input.value > 100) {
    return { ok: false, reason: 'Une remise en pourcentage ne peut pas dépasser 100 %.' }
  }
  return { ok: true }
}

/** Calcule le montant effectif de remise (plafonné à `amountDue`, arrondi au centime). */
export function computeEffectiveDiscount(
  amountDue: number,
  policy: { kind: DiscountKindValue; value: number },
): number {
  if (amountDue <= 0) return 0
  const raw = policy.kind === 'PERCENT' ? (amountDue * policy.value) / 100 : policy.value
  const clamped = Math.min(amountDue, Math.max(0, raw))
  return Math.round(clamped * 100) / 100
}
