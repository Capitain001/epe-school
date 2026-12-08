import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  areTermsWithinAcademicYear,
  getAcademicYearName,
  isAcademicYearPeriodValid,
} from '../src/services/academic-year/policy.ts'

test('academic year end date must be after its start date', () => {
  assert.equal(
    isAcademicYearPeriodValid(new Date('2026-09-01'), new Date('2027-07-15')),
    true,
  )
  assert.equal(
    isAcademicYearPeriodValid(new Date('2027-07-15'), new Date('2026-09-01')),
    false,
  )
  assert.equal(
    isAcademicYearPeriodValid(new Date('2026-09-01'), new Date('2026-09-01')),
    false,
  )
})

test('academic year dates must continue to contain its existing terms', () => {
  const academicYear = {
    startDate: new Date('2026-09-01T00:00:00.000Z'),
    endDate: new Date('2027-07-15T00:00:00.000Z'),
  }
  const term = {
    startDate: new Date('2026-09-10T00:00:00.000Z'),
    endDate: new Date('2026-12-20T00:00:00.000Z'),
  }

  assert.equal(areTermsWithinAcademicYear([term], academicYear), true)
  assert.equal(
    areTermsWithinAcademicYear([term], { ...academicYear, endDate: new Date('2026-12-19T00:00:00.000Z') }),
    false,
  )
})

test('academic year name is derived from dates with an optional suffix', () => {
  const startDate = new Date('2025-09-01T00:00:00.000Z')
  const endDate = new Date('2026-07-15T00:00:00.000Z')

  assert.equal(getAcademicYearName(startDate, endDate), '2025-2026')
  assert.equal(getAcademicYearName(startDate, endDate, ' A '), '2025-2026 A')
})
