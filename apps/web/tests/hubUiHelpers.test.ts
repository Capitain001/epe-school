import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  describeFounderSyncStatus,
  describeHubEnrollmentStatus,
  formatFrenchDateTime,
  formatMoneyAmount,
  statusBadgeClass,
} from '../src/client/hubs/hubUiHelpers.ts'

describe('T1d-suite UI — helpers purs (Postes locaux & Vue multi-sites)', () => {
  it('décrit les statuts d’enrôlement hub', () => {
    assert.deepEqual(describeHubEnrollmentStatus('ACTIVE'), { label: 'Actif', tone: 'success' })
    assert.deepEqual(describeHubEnrollmentStatus('PENDING'), { label: 'En attente', tone: 'warning' })
    assert.deepEqual(describeHubEnrollmentStatus('REVOKED'), { label: 'Révoqué', tone: 'danger' })
  })

  it('décrit les statuts de synchronisation fondateur et signale SYNCING comme provisoire', () => {
    assert.equal(describeFounderSyncStatus('SYNCED').provisional, false)
    assert.equal(describeFounderSyncStatus('SYNCING').provisional, true)
    assert.equal(describeFounderSyncStatus('OFFLINE').tone, 'warning')
    assert.equal(describeFounderSyncStatus('NEVER_SYNCED').tone, 'neutral')
    assert.ok(statusBadgeClass('info').includes('rounded-xs'))
  })

  it('formate les montants et dates sans planter sur une devise inconnue ou une date nulle', () => {
    assert.ok(formatMoneyAmount(12500, 'XOF').includes('12'))
    assert.ok(formatMoneyAmount(100, 'INCONNU').includes('INCONNU'))
    assert.equal(formatFrenchDateTime(null), '—')
    assert.equal(formatFrenchDateTime('invalide'), '—')
    assert.notEqual(formatFrenchDateTime('2026-12-21T16:00:00.000Z'), '—')
  })
})
