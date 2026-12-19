// Règles pures d'attribution et de consommation de plages de numéros hors ligne.

export type NumberSequenceKindValue = 'RECEIPT' | 'MATRICULE'

export function computeNextRangeBounds(maxToValue: number, size: number): { fromValue: number; toValue: number } {
  const safeMax = Math.max(0, Math.floor(maxToValue))
  const safeSize = Math.max(1, Math.floor(size))
  const fromValue = safeMax + 1
  return { fromValue, toValue: fromValue + safeSize - 1 }
}

export function isRangeExhausted(range: { nextValue: number; toValue: number }): boolean {
  return range.nextValue > range.toValue
}

export function remainingInRange(range: { nextValue: number; toValue: number }): number {
  return Math.max(0, range.toValue - range.nextValue + 1)
}

export function formatRangeNumber(sequence: NumberSequenceKindValue, year: number, value: number): string {
  if (sequence === 'RECEIPT') return `REC-${year}-${String(value).padStart(5, '0')}`
  return `${year}-${String(value).padStart(4, '0')}`
}
