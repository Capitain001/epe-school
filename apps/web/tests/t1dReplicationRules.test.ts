import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  computeReplicationBackoffMs,
  isSchoolHubActive,
  REPLICATION_MAX_BACKOFF_MS,
  REPLICATION_MIN_BACKOFF_MS,
  shouldTriggerReplicationReset,
} from '../src/modules/sync/replicationPolicy.ts'

describe('T1d — politique de réplication hub ↔ cloud (D16, D18)', () => {
  it('calcule le backoff exponentiel de 1 s jusqu’au plafond de 5 min', () => {
    assert.equal(computeReplicationBackoffMs(0), 0)
    assert.equal(computeReplicationBackoffMs(1), REPLICATION_MIN_BACKOFF_MS)
    assert.equal(computeReplicationBackoffMs(2), 2_000)
    assert.equal(computeReplicationBackoffMs(3), 4_000)
    assert.equal(computeReplicationBackoffMs(10), REPLICATION_MAX_BACKOFF_MS)
    assert.equal(computeReplicationBackoffMs(50), REPLICATION_MAX_BACKOFF_MS)
  })

  it('détecte un hub recréé (hubLastSeq < lastReplicatedSeq) → RESET', () => {
    assert.equal(shouldTriggerReplicationReset({ hubLastSeq: 4, lastReplicatedSeq: 20 }), true)
    assert.equal(shouldTriggerReplicationReset({ hubLastSeq: 20, lastReplicatedSeq: 20 }), false)
    assert.equal(shouldTriggerReplicationReset({ hubLastSeq: 25, lastReplicatedSeq: 20 }), false)
  })

  it('détermine si un hub est actif sur la fenêtre de 24 h (D16)', () => {
    const now = new Date('2026-12-19T12:00:00.000Z')
    assert.equal(isSchoolHubActive(null, now), false)
    assert.equal(isSchoolHubActive(new Date('2026-12-19T10:00:00.000Z'), now), true)
    assert.equal(isSchoolHubActive(new Date('2026-12-17T10:00:00.000Z'), now), false)
  })
})
