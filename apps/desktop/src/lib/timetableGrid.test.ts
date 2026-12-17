import { describe, expect, test } from 'bun:test'
import { formatDuration, gridBounds, slotPlacement, subjectHue, toMinutes } from './timetableGrid'

describe('grille de l’emploi du temps', () => {
  test('minutes depuis minuit', () => expect(toMinutes('08:30')).toBe(510))
  test('plage minimale 7 h – 17 h', () => expect(gridBounds([])).toEqual({ startHour: 7, endHour: 17 }))
  test('plage élargie aux créneaux hors plage', () => {
    expect(gridBounds([{ startTime: '06:30', endTime: '18:15' }])).toEqual({ startHour: 6, endHour: 19 })
  })
  test('position d’un créneau en pourcentage', () => {
    const placement = slotPlacement({ startTime: '08:00', endTime: '10:00' }, { startHour: 7, endHour: 17 })
    expect(placement.top).toBeCloseTo(10)
    expect(placement.height).toBeCloseTo(20)
    expect(placement.minutes).toBe(120)
  })
  test('un créneau qui dépasse la plage est tronqué', () => {
    const placement = slotPlacement({ startTime: '16:00', endTime: '19:00' }, { startHour: 7, endHour: 17 })
    expect(placement.minutes).toBe(60)
  })
  test('teinte stable et bornée', () => {
    expect(subjectHue('math')).toBe(subjectHue('math'))
    expect(subjectHue('math')).toBeGreaterThanOrEqual(0)
    expect(subjectHue('math')).toBeLessThan(360)
  })
  test('durée lisible', () => {
    expect(formatDuration(45)).toBe('45 min')
    expect(formatDuration(120)).toBe('2 h')
    expect(formatDuration(90)).toBe('1 h 30')
  })
})
