import { describe, expect, test } from 'bun:test'
import { describeBalance, splitIntoInstallments } from './financeLot6'

describe('financeLot6', () => {
  test('describeBalance distingue soldé, reste dû et crédit (trop-perçu D3)', () => {
    expect(describeBalance(0).tone).toBe('success')
    expect(describeBalance(25000).tone).toBe('warning')
    expect(describeBalance(-10000).tone).toBe('accent')
    expect(describeBalance(-10000).label).toContain('Crédit')
  })

  test('splitIntoInstallments garantit une somme exacte même avec reste de division', () => {
    const parts = splitIntoInstallments(100000, 3, '2026-10-05')
    expect(parts).toHaveLength(3)
    const sumCents = parts.reduce((acc, p) => acc + Math.round(p.amount * 100), 0)
    expect(sumCents).toBe(10000000)
    expect(parts[0]!.dueDate).toBe('2026-10-05')
    expect(parts[1]!.dueDate).toBe('2026-11-05')
    expect(parts[2]!.dueDate).toBe('2026-12-05')
  })
})
