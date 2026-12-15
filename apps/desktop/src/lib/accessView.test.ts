import { expect, test } from 'bun:test'
import {
  buildMemberConfirmKey,
  describeDevice,
  describePerson,
  describeRoles,
  describeSessionState,
  hasUnblockableRole,
} from './accessView'

test('rôles : libellés et comptes non bloquables', () => {
  expect(describeRoles(['TEACHER', 'PERSONNEL'])).toBe('Enseignant, Personnel')
  expect(describeRoles(['AUTRE'])).toBe('AUTRE')
  expect(hasUnblockableRole(['TEACHER', 'DIRECTOR'])).toBe(true)
  expect(hasUnblockableRole(['TEACHER'])).toBe(false)
})

test('personne : nom complet, à défaut courriel', () => {
  expect(describePerson({ firstName: 'Kossi', lastName: 'Mensah', email: 'k@epe.test' })).toBe('Mensah Kossi')
  expect(describePerson({ firstName: null, lastName: null, email: 'k@epe.test' })).toBe('k@epe.test')
})

test('état de session : libellé avec motif de coupure', () => {
  expect(describeSessionState('ACTIVE', null)).toBe('En cours')
  expect(describeSessionState('ENDED', null)).toBe('Terminée')
  expect(describeSessionState('REVOKED', 'ADMIN_REVOKED')).toBe('Coupée (par l’école)')
  expect(describeSessionState('REVOKED', null)).toBe('Coupée')
})

test('appareil : parties inconnues omises', () => {
  expect(describeDevice({ type: 'DESKTOP', os: 'Windows', browser: null })).toBe('Ordinateur · Windows')
  expect(describeDevice({ type: 'XYZ', os: null, browser: null })).toBe('Appareil')
})

test('clé de confirmation propre au membre', () => {
  expect(buildMemberConfirmKey('abc')).toBe('member-abc')
})
