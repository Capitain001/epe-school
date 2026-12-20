import { describe, expect, test } from 'bun:test'
import { splitYearIntoPeriods, suggestAcademicYearDates } from './academicCalendar'

describe('périodes paramétrables par année', () => {
  test('deux années ont des périodes différentes : rien n’est écrit en dur', () => {
    const y1 = splitYearIntoPeriods('2025-09-01', '2026-06-30', 'TRIMESTER')
    const y2 = splitYearIntoPeriods('2026-10-05', '2027-07-16', 'TRIMESTER')
    expect(y1).toHaveLength(3)
    expect(y2).toHaveLength(3)
    expect(y1[0].startDate).toBe('2025-09-01')
    expect(y2[0].startDate).toBe('2026-10-05')
    expect(y1[2].endDate).toBe('2026-06-30')
    expect(y2[2].endDate).toBe('2027-07-16')
    expect(y1.map((p) => p.endDate)).not.toEqual(y2.map((p) => p.endDate))
  })

  test('modifier les dates d’une année ne touche pas celles de l’année suivante', () => {
    const next = splitYearIntoPeriods('2026-09-01', '2027-06-30', 'TRIMESTER')
    const editedCurrent = splitYearIntoPeriods('2025-09-15', '2026-07-10', 'TRIMESTER')
    expect(splitYearIntoPeriods('2026-09-01', '2027-06-30', 'TRIMESTER')).toEqual(next)
    expect(editedCurrent[0].startDate).toBe('2025-09-15')
  })

  test('le découpage est contigu et couvre toute l’année, en trimestres comme en semestres', () => {
    for (const [kind, count] of [['TRIMESTER', 3], ['SEMESTER', 2]] as const) {
      const periods = splitYearIntoPeriods('2026-09-01', '2027-06-30', kind)
      expect(periods).toHaveLength(count)
      expect(periods[0].startDate).toBe('2026-09-01')
      expect(periods.at(-1)!.endDate).toBe('2027-06-30')
      for (let i = 1; i < periods.length; i++) {
        const previousEnd = new Date(`${periods[i - 1].endDate}T00:00:00Z`).getTime()
        expect(new Date(`${periods[i].startDate}T00:00:00Z`).getTime() - previousEnd).toBe(86_400_000)
      }
    }
  })

  test('année suggérée : septembre à juin, selon la date du jour', () => {
    expect(suggestAcademicYearDates(new Date('2026-12-20T00:00:00Z'))).toEqual({ startDate: '2026-09-01', endDate: '2027-06-30' })
    expect(suggestAcademicYearDates(new Date('2027-03-01T00:00:00Z'))).toEqual({ startDate: '2026-09-01', endDate: '2027-06-30' })
  })
})
