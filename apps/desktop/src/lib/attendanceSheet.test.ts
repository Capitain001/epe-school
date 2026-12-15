import { describe, expect, test } from 'bun:test'
import { describeAttendanceSyncState, formatLocalDate, getLocalIsoDayOfWeek } from './attendanceSheet'

describe('feuille d’appel', () => {
  test('date et jour de l’appareil', () => {
    const monday = new Date(2026, 11, 7, 0, 30)
    expect(formatLocalDate(monday)).toBe('2026-12-07')
    expect(getLocalIsoDayOfWeek(monday)).toBe(1)
    expect(getLocalIsoDayOfWeek(new Date(2026, 11, 13))).toBe(7)
  })
  test('état de la synchro', () => {
    expect(describeAttendanceSyncState({ pending: 0, syncedAt: null, error: null })).toBe('')
    expect(describeAttendanceSyncState({ pending: 2, syncedAt: new Date(), error: 'Serveur injoignable' })).toBe(
      'Serveur injoignable · 2 en attente d’envoi',
    )
    expect(describeAttendanceSyncState({ pending: 0, syncedAt: new Date(2026, 11, 7, 10, 2), error: null })).toBe(
      'Synchronisé à 10:02',
    )
  })
})
