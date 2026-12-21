import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  matchGuardianCandidate,
  normalizePhoneNumber,
  type ExistingGuardianSnapshot,
} from '../src/modules/import/guardianMatching.ts'

const GUARDIANS: ExistingGuardianSnapshot[] = [
  {
    guardianId: 'g-1',
    userId: 'u-1',
    firstName: 'Kossi',
    lastName: 'Agbo',
    phone: '+228 90 11 22 33',
  },
]

test('normalizePhoneNumber aligne les formats locaux et +228', () => {
  assert.equal(normalizePhoneNumber('+228 90 11 22 33'), '90112233')
  assert.equal(normalizePhoneNumber('00228-90.11.22.33'), '90112233')
  assert.equal(normalizePhoneNumber('90 11 22 33'), '90112233')
})

test('même téléphone et même nom → réutilisation automatique', () => {
  const res = matchGuardianCandidate(
    { firstName: 'Kossi', lastName: 'AGBO', phone: '90 11 22 33' },
    GUARDIANS,
  )
  assert.equal(res.kind, 'REUSE')
  if (res.kind === 'REUSE') {
    assert.equal(res.guardianId, 'g-1')
  }
})

test('même téléphone mais nom différent → confirmation obligatoire (jamais de fusion silencieuse)', () => {
  const res = matchGuardianCandidate(
    { firstName: 'Koffi', lastName: 'Agbo', phone: '90112233' },
    GUARDIANS,
  )
  assert.equal(res.kind, 'CONFIRM')
  if (res.kind === 'CONFIRM') {
    assert.equal(res.guardianId, 'g-1')
    assert.match(res.message, /Kossi Agbo/)
    assert.match(res.message, /Koffi Agbo/)
  }
})

test('téléphone inconnu → création d’un nouveau tuteur', () => {
  const res = matchGuardianCandidate(
    { firstName: 'Afi', lastName: 'Mensah', phone: '91 22 33 44' },
    GUARDIANS,
  )
  assert.equal(res.kind, 'CREATE')
})
