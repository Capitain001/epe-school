import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validatePasswordChange, validatePasswordShape } from '../src/services/user/policy.ts'
import { parseBrowser, parseDeviceKind, parseOs, readDeviceInfo } from '../src/services/user-device/policy.ts'
import { classifyLogin, resolveSessionState } from '../src/services/user-session/policy.ts'

const headers = (values: Record<string, string>) => ({ get: (name: string) => values[name.toLowerCase()] ?? null })

test('mot de passe : longueur et différence avec l’actuel', () => {
  assert.equal(validatePasswordShape('12345678'), null)
  assert.match(validatePasswordShape('1234567') ?? '', /au moins 8/)
  assert.match(validatePasswordShape('x'.repeat(129)) ?? '', /dépasser 128/)
  assert.equal(validatePasswordChange('ancien-mdp', 'nouveau-mdp'), null)
  assert.match(validatePasswordChange('meme-mdp-1', 'meme-mdp-1') ?? '', /différent/)
  assert.match(validatePasswordChange('ancien-mdp', 'court') ?? '', /au moins 8/)
})

test('appareil : identifiant annoncé, valeurs nettoyées', () => {
  const info = readDeviceInfo(headers({ 'x-device-id': 'abc-123', 'x-device-os': 'Windows 11', 'x-device-type': 'desktop', 'x-device-app': 'École<script>' }), 'Mozilla/5.0')
  assert.equal(info.deviceId, 'abc-123')
  assert.equal(info.deviceType, 'DESKTOP')
  assert.equal(info.os, 'Windows 11')
  assert.equal(info.app, 'colescript') // caractères hors liste retirés
})

test('appareil : sans identifiant, déduit de l’agent utilisateur (stable)', () => {
  const ua = 'Mozilla/5.0 (Linux; Android 14) Mobile Chrome/120'
  const a = readDeviceInfo(headers({}), ua)
  assert.match(a.deviceId, /^ua-[0-9a-f]{16}$/)
  assert.equal(a.deviceId, readDeviceInfo(headers({}), ua).deviceId)
  assert.notEqual(a.deviceId, readDeviceInfo(headers({}), 'autre').deviceId)
  assert.equal(a.deviceType, 'MOBILE')
  assert.equal(a.os, 'Android')
  assert.equal(parseBrowser(ua), 'Chrome')
})

test('agent utilisateur : systèmes et types', () => {
  assert.equal(parseOs('Mozilla/5.0 (Windows NT 10.0) Edg/120'), 'Windows')
  assert.equal(parseBrowser('Mozilla/5.0 (Windows NT 10.0) Edg/120'), 'Edge')
  assert.equal(parseDeviceKind('Mozilla/5.0 (iPad; CPU OS 17)'), 'TABLET')
  assert.equal(parseDeviceKind(null), 'UNKNOWN')
})

test('connexion : première, nouvel appareil, ordinaire', () => {
  assert.equal(classifyLogin({ isFirstLoginOfUser: true, isFirstOnDevice: true }), 'FIRST_LOGIN')
  assert.equal(classifyLogin({ isFirstLoginOfUser: false, isFirstOnDevice: true }), 'NEW_DEVICE')
  assert.equal(classifyLogin({ isFirstLoginOfUser: false, isFirstOnDevice: false }), 'LOGIN')
})

test('état de session : révoquée, active, terminée', () => {
  const now = new Date('2026-12-15T08:00:00Z')
  const future = new Date('2026-12-16T08:00:00Z')
  assert.equal(resolveSessionState({ revokedAt: now, authSessionExpiresAt: future, now }), 'REVOKED')
  assert.equal(resolveSessionState({ revokedAt: null, authSessionExpiresAt: future, now }), 'ACTIVE')
  assert.equal(resolveSessionState({ revokedAt: null, authSessionExpiresAt: null, now }), 'ENDED')
  assert.equal(resolveSessionState({ revokedAt: null, authSessionExpiresAt: new Date('2026-12-14T08:00:00Z'), now }), 'ENDED')
})
