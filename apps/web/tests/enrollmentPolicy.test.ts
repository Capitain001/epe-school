import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkChange, checkCreate } from '../src/services/enrollment/policy.ts'
import { isCurrentEnrollment } from '../src/services/enrollment/scope.ts'

const open = { maxStudents: 30, activeCount: 10 }

test('inscription : élève actif, pas d’inscription dans l’année, place disponible', () => {
  assert.deepEqual(checkCreate({ studentStatus: 'ACTIVE', hasActiveInYear: false, target: open }), { ok: true })
})

test('inscription refusée si une inscription ACTIVE existe déjà dans l’année', () => {
  assert.deepEqual(checkCreate({ studentStatus: 'ACTIVE', hasActiveInYear: true, target: open }), {
    ok: false,
    reason: 'ALREADY_ENROLLED_IN_YEAR',
  })
})

test('inscription refusée pour un élève transféré ou ancien', () => {
  for (const studentStatus of ['TRANSFERRED', 'ALUMNI'] as const) {
    assert.deepEqual(checkCreate({ studentStatus, hasActiveInYear: false, target: open }), { ok: false, reason: 'STUDENT_INACTIVE' })
  }
})

test('classe pleine : refus ; sans effectif max : jamais pleine', () => {
  const full = { maxStudents: 30, activeCount: 30 }
  assert.deepEqual(checkCreate({ studentStatus: 'ACTIVE', hasActiveInYear: false, target: full }), { ok: false, reason: 'CLASSROOM_FULL' })
  const unlimited = { maxStudents: null, activeCount: 500 }
  assert.deepEqual(checkCreate({ studentStatus: 'ACTIVE', hasActiveInYear: false, target: unlimited }), { ok: true })
})

const current = { classroomId: 'a', academicYearId: 'y1' }

test('changement de classe dans la même année avec une place', () => {
  assert.deepEqual(checkChange({ current, target: { ...open, classroomId: 'b', academicYearId: 'y1' } }), { ok: true })
})

test('changement vers la même classe refusé', () => {
  assert.deepEqual(checkChange({ current, target: { ...open, classroomId: 'a', academicYearId: 'y1' } }), { ok: false, reason: 'SAME_CLASSROOM' })
})

test('changement vers une autre année refusé', () => {
  assert.deepEqual(checkChange({ current, target: { ...open, classroomId: 'b', academicYearId: 'y2' } }), { ok: false, reason: 'YEAR_MISMATCH' })
})

test('changement vers une classe pleine refusé', () => {
  assert.deepEqual(
    checkChange({ current, target: { maxStudents: 5, activeCount: 5, classroomId: 'b', academicYearId: 'y1' } }),
    { ok: false, reason: 'CLASSROOM_FULL' },
  )
})

test('inscription courante : sans date de sortie et non supprimée', () => {
  assert.equal(isCurrentEnrollment({ leftAt: null, deletedAt: null }), true)
  assert.equal(isCurrentEnrollment({ leftAt: new Date('2026-12-01') }), false)
  assert.equal(isCurrentEnrollment({ leftAt: null, deletedAt: new Date('2026-12-01') }), false)
})
