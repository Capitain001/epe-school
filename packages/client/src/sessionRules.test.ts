import { describe, expect, test } from 'bun:test'
import { restoreSession, shouldStopLocalHub, toPersistedSession, type StoredSession } from './sessionRules'

const local: StoredSession = { hubUrl: 'http://127.0.0.1:3210', token: 'secret', schoolId: 's1', userId: 'u1', local: true }
const remote: StoredSession = { hubUrl: 'http://192.168.1.10:3210', token: null, schoolId: null }

describe('session écrite et relue', () => {
  test('le jeton n’est jamais écrit', () => {
    expect(JSON.stringify(toPersistedSession(local))).not.toContain('secret')
  })
  test('le jeton du coffre est rattaché à la session relue', () => {
    expect(restoreSession(JSON.stringify(toPersistedSession(local)), 'secret')).toEqual(local)
  })
  test('sans jeton, l’école active est oubliée', () => {
    expect(restoreSession(JSON.stringify(toPersistedSession(local)), null)).toMatchObject({ token: null, schoolId: null })
  })
  test('sans compte connu, il faut se reconnecter', () => {
    expect(restoreSession(JSON.stringify({ hubUrl: 'http://x', schoolId: 's1' }), 'secret')?.schoolId).toBeNull()
  })
  test('un jeton en clair hérité est ignoré', () => {
    expect(restoreSession(JSON.stringify(local), null)?.token).toBeNull()
  })
  test('le nom de l’école active est gardé pour l’affichage', () => {
    const named = { ...local, schoolName: 'Lycée Test' }
    expect(restoreSession(JSON.stringify(toPersistedSession(named)), 'secret')?.schoolName).toBe('Lycée Test')
  })
  test('sans jeton, le nom de l’école est oublié avec l’école', () => {
    expect(restoreSession(JSON.stringify({ ...toPersistedSession(local), schoolName: 'Lycée Test' }), null)?.schoolName).toBeUndefined()
  })
  test('contenu absent ou illisible', () => {
    expect(restoreSession(null, 'secret')).toBeNull()
    expect(restoreSession('{', 'secret')).toBeNull()
    expect(restoreSession('{}', 'secret')).toBeNull()
  })
})

describe('arrêt du hub de cet appareil', () => {
  test('en changeant de serveur', () => {
    expect(shouldStopLocalHub(local, null)).toBe(true)
    expect(shouldStopLocalHub(local, remote)).toBe(true)
  })
  test('pas à la déconnexion', () => {
    expect(shouldStopLocalHub(local, { ...local, token: null, schoolId: null })).toBe(false)
  })
  test('pas pour un hub distant', () => {
    expect(shouldStopLocalHub(remote, null)).toBe(false)
  })
})
