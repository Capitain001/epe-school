import { describe, expect, test } from 'bun:test'
import { formatHonorsSummary, STANDARD_SCALE_20 } from './evaluationLot5'

describe('evaluationLot5', () => {
  test('formatHonorsSummary trie par seuil croissant', () => {
    const out = formatHonorsSummary([
      { min: 16, label: 'Très bien' },
      { min: 10, label: 'Passable' },
    ])
    expect(out).toBe('≥ 10 Passable · ≥ 16 Très bien')
  })

  test('formatHonorsSummary gère une liste vide ou invalide', () => {
    expect(formatHonorsSummary([])).toBe('Aucune mention')
    expect(formatHonorsSummary(null)).toBe('Aucune mention')
  })

  test('STANDARD_SCALE_20 a des seuils cohérents', () => {
    expect(STANDARD_SCALE_20.passMark).toBeLessThanOrEqual(STANDARD_SCALE_20.maxScore)
    for (const h of STANDARD_SCALE_20.honors) {
      expect(h.min).toBeGreaterThanOrEqual(0)
      expect(h.min).toBeLessThanOrEqual(STANDARD_SCALE_20.maxScore)
    }
  })
})
