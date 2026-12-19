// Règles pures pour les échelles de notation et mentions.

export type HonorThreshold = { min: number; label: string }

export function validateGradingScale(input: {
  maxScore: number
  passMark: number
  honors: readonly HonorThreshold[]
}): { ok: true } | { ok: false; reason: string } {
  if (input.maxScore <= 0) return { ok: false, reason: 'Le barème maximal doit être positif.' }
  if (input.passMark < 0 || input.passMark > input.maxScore) {
    return { ok: false, reason: 'La note de passage doit être comprise entre 0 et le barème maximal.' }
  }
  for (const h of input.honors) {
    if (h.min < 0 || h.min > input.maxScore) {
      return { ok: false, reason: `Le seuil de la mention « ${h.label} » dépasse le barème.` }
    }
  }
  return { ok: true }
}

/** Renvoie la mention la plus haute atteinte par une moyenne, ou null. */
export function resolveHonor(average: number | null, honors: readonly HonorThreshold[]): string | null {
  if (average === null || Number.isNaN(average) || honors.length === 0) return null
  const sorted = [...honors].sort((a, b) => b.min - a.min)
  return sorted.find((h) => average >= h.min)?.label ?? null
}
