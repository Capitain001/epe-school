import { describe, expect, test } from 'bun:test'
import { describeCashDifference, monthDateRange } from './treasuryLot41'

describe('treasuryLot41', () => {
  test('describeCashDifference distingue équilibre, excédent et manquant', () => {
    expect(describeCashDifference(0).tone).toBe('success')
    expect(describeCashDifference(1500).tone).toBe('warning')
    expect(describeCashDifference(-500).tone).toBe('danger')
  })

  test('monthDateRange produit un intervalle semi-ouvert [from, to) y compris en décembre', () => {
    expect(monthDateRange('2026-12')).toEqual({
      fromIso: '2026-12-01T00:00:00.000Z',
      toIso: '2027-01-01T00:00:00.000Z',
    })
    expect(monthDateRange('2026-02')).toEqual({
      fromIso: '2026-02-01T00:00:00.000Z',
      toIso: '2026-03-01T00:00:00.000Z',
    })
  })
})
