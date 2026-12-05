import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isAcademicYearPeriodValid } from '../src/services/academic-year/policy.ts'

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
