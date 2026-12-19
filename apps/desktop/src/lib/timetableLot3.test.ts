import { describe, expect, test } from 'bun:test'
import { nextPeriodOrder, STANDARD_TIME_PERIODS } from './timetableLot3'

describe('timetableLot3', () => {
  test('la grille standard est ordonnée et sans chevauchement', () => {
    for (let i = 0; i < STANDARD_TIME_PERIODS.length; i++) {
      const current = STANDARD_TIME_PERIODS[i]!
      expect(current.startTime < current.endTime).toBe(true)
      if (i > 0) {
        const prev = STANDARD_TIME_PERIODS[i - 1]!
        expect(current.order).toBeGreaterThan(prev.order)
        expect(current.startTime >= prev.endTime).toBe(true)
      }
    }
  })

  test('nextPeriodOrder propose 1 sur liste vide puis max + 1', () => {
    expect(nextPeriodOrder([])).toBe(1)
    expect(nextPeriodOrder([{ order: 2 }, { order: 5 }])).toBe(6)
  })
})
