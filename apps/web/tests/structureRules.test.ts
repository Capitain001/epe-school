import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isTermPeriodValid, isTermWithinAcademicYear } from '../src/services/term/policy.ts'
import { canRemoveClassroom } from '../src/services/classroom/policy.ts'

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`)
const year = { startDate: d('2026-09-01'), endDate: d('2027-07-15') }

test('une période doit finir après son début', () => {
  assert.equal(isTermPeriodValid(d('2026-09-01'), d('2026-12-15')), true)
  assert.equal(isTermPeriodValid(d('2026-12-15'), d('2026-12-15')), false)
  assert.equal(isTermPeriodValid(d('2026-12-15'), d('2026-09-01')), false)
})

test('une période doit tenir dans son année scolaire (bornes incluses)', () => {
  assert.equal(isTermWithinAcademicYear({ startDate: d('2026-09-01'), endDate: d('2026-12-15') }, year), true)
  assert.equal(isTermWithinAcademicYear({ startDate: d('2027-04-01'), endDate: d('2027-07-15') }, year), true)
  assert.equal(isTermWithinAcademicYear({ startDate: d('2026-08-31'), endDate: d('2026-12-15') }, year), false)
  assert.equal(isTermWithinAcademicYear({ startDate: d('2027-04-01'), endDate: d('2027-07-16') }, year), false)
})

test('une classe avec des élèves inscrits ne peut pas être retirée', () => {
  assert.equal(canRemoveClassroom(0), true)
  assert.equal(canRemoveClassroom(1), false)
})
