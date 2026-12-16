import assert from 'node:assert/strict'
import { test } from 'node:test'
import { flattenStudentIdentity, matriculePrefix, nextMatricule } from '../src/services/student/policy.ts'

test('premier matricule de l’année : séquence 0001', () => {
  assert.equal(nextMatricule(2026, null), '20260001')
})

test('incrémente la séquence du dernier matricule', () => {
  assert.equal(nextMatricule(2026, '20260009'), '20260010')
  assert.equal(nextMatricule(2026, '20260999'), '20261000')
})

test('un matricule d’une autre année repart à 0001', () => {
  assert.equal(nextMatricule(2027, '20260042'), '20270001')
})

test('matricule illisible : on repart de 0001 plutôt que NaN', () => {
  assert.equal(nextMatricule(2026, '2026abcd'), '20260001')
})

test('préfixe = année', () => {
  assert.equal(matriculePrefix(2026), '2026')
})

test('l’identité de la personne est remontée au niveau du dossier élève', () => {
  assert.deepEqual(
    flattenStudentIdentity({ id: 's1', matricule: '20260001', user: { firstName: 'Ama', lastName: 'Agbo' } }),
    { id: 's1', matricule: '20260001', firstName: 'Ama', lastName: 'Agbo' },
  )
})
