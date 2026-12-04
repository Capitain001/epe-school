import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createApiFetch } from '../src/client/auth/createApiFetch.ts'
import { getUniqueSchools } from '../src/client/auth/authRequests.ts'
import { shareInvitationLink } from '../src/client/auth/shareInvitationLink.ts'

test('apiFetch ajoute le jeton et signale le 401', async () => {
  let seen = ''
  let unauthorized = 0
  const apiFetch = createApiFetch({
    baseUrl: 'https://api.test',
    getToken: async () => 't1',
    onUnauthorized: () => unauthorized++,
    fetchImpl: async (url, init) => {
      seen = `${url} ${new Headers(init?.headers).get('authorization')}`
      return new Response(null, { status: 401 })
    },
  })
  await apiFetch('/api/x')
  assert.equal(seen, 'https://api.test/api/x Bearer t1')
  assert.equal(unauthorized, 1)
})

test('une école par entrée même avec plusieurs rôles', () => {
  const school = { id: 's1', name: 'A' }
  assert.deepEqual(getUniqueSchools([{ role: 'ADMIN', school }, { role: 'TEACHER', school }]), [school])
})

test('partage : repli sur la copie, annulation respectée', async () => {
  const copy = async () => {}
  assert.equal(await shareInvitationLink('u', { copy }), 'copied')
  const abort = async () => { throw Object.assign(new Error(), { name: 'AbortError' }) }
  assert.equal(await shareInvitationLink('u', { share: abort, copy }), 'cancelled')
})
