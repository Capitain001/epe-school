import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canReviewJustification, isValidJustificationRange } from '../src/services/absence-justification/policy.ts'
import { validateSlotExceptionShape } from '../src/services/slot-exception/policy.ts'

test('absence-justification : dates ordonnées (fromDate <= toDate)', () => {
  assert.equal(isValidJustificationRange(new Date('2026-10-01'), new Date('2026-10-01')), true)
  assert.equal(isValidJustificationRange(new Date('2026-10-01'), new Date('2026-10-03')), true)
  assert.equal(isValidJustificationRange(new Date('2026-10-05'), new Date('2026-10-03')), false)
})

test('absence-justification : seul PENDING peut être approuvé ou refusé', () => {
  assert.deepEqual(canReviewJustification('PENDING'), { ok: true })
  assert.equal(canReviewJustification('APPROVED').ok, false)
  assert.equal(canReviewJustification('REJECTED').ok, false)
})

test('slot-exception : SUBSTITUTED exige un remplaçant, MOVED exige salle ou période', () => {
  assert.deepEqual(validateSlotExceptionShape({ kind: 'CANCELED' }), { ok: true })
  assert.equal(validateSlotExceptionShape({ kind: 'SUBSTITUTED' }).ok, false)
  assert.deepEqual(validateSlotExceptionShape({ kind: 'SUBSTITUTED', substituteTeacherId: 't1' }), { ok: true })
  assert.equal(validateSlotExceptionShape({ kind: 'MOVED' }).ok, false)
  assert.deepEqual(validateSlotExceptionShape({ kind: 'MOVED', roomId: 'r1' }), { ok: true })
  assert.deepEqual(validateSlotExceptionShape({ kind: 'MOVED', periodId: 'p1' }), { ok: true })
})
