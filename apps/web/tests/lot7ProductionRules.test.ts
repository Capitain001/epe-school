import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  computeNextRangeBounds,
  formatRangeNumber,
  isRangeExhausted,
  remainingInRange,
} from '../src/services/number-range/policy.ts'
import { mapAttendanceResultToOutcome, replayResponseFromReceipt } from '../src/services/sync-receipt/policy.ts'
import { computePurgeCutoffs, RETENTION_DAYS } from '../src/modules/maintenance/retentionPolicy.ts'

test('number-range : calcul des bornes, épuisement et formatage', () => {
  assert.deepEqual(computeNextRangeBounds(0, 500), { fromValue: 1, toValue: 500 })
  assert.deepEqual(computeNextRangeBounds(500, 200), { fromValue: 501, toValue: 700 })

  assert.equal(isRangeExhausted({ nextValue: 500, toValue: 500 }), false)
  assert.equal(remainingInRange({ nextValue: 500, toValue: 500 }), 1)
  assert.equal(isRangeExhausted({ nextValue: 501, toValue: 500 }), true)
  assert.equal(remainingInRange({ nextValue: 501, toValue: 500 }), 0)

  assert.equal(formatRangeNumber('RECEIPT', 2026, 42), 'REC-2026-00042')
  assert.equal(formatRangeNumber('MATRICULE', 2026, 7), '2026-0007')
})

test('sync-receipt : mapping outcome et réponse de rejeu idempotent', () => {
  assert.equal(mapAttendanceResultToOutcome({ rejectedReason: null }), 'APPLIED')
  assert.equal(
    mapAttendanceResultToOutcome({ rejectedReason: 'Conflit', currentUpdatedAt: '2026-12-18T00:00:00.000Z' }),
    'CONFLICT_SERVER_WINS',
  )
  assert.equal(mapAttendanceResultToOutcome({ rejectedReason: 'Refus métier' }), 'REJECTED')

  assert.deepEqual(replayResponseFromReceipt('APPLIED'), { rejectedReason: null })
  assert.ok(replayResponseFromReceipt('CONFLICT_SERVER_WINS').rejectedReason)
  assert.ok(replayResponseFromReceipt('REJECTED').rejectedReason)
})

test('maintenance R4 : dates limites 30 j (ImportRow) et 90 j (SyncReceipt, rawPayload)', () => {
  const now = new Date('2026-12-18T00:00:00.000Z')
  const cutoffs = computePurgeCutoffs(now)
  assert.equal(RETENTION_DAYS.IMPORT_ROWS, 30)
  assert.equal(RETENTION_DAYS.SYNC_RECEIPTS, 90)
  assert.equal(RETENTION_DAYS.PAYMENT_TX_RAW_PAYLOAD, 90)
  assert.equal(cutoffs.importRowsBefore.toISOString(), '2026-11-18T00:00:00.000Z')
  assert.equal(cutoffs.syncReceiptsBefore.toISOString(), '2026-09-19T00:00:00.000Z')
  assert.equal(cutoffs.paymentTxPayloadsBefore.toISOString(), '2026-09-19T00:00:00.000Z')
})
