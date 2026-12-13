import test from 'node:test'
import assert from 'node:assert/strict'
import { createRpcClient, NetworkError, reviveDates } from '../src/client.ts'

type Actions = { getThingsAction: (input: { id: string }) => Promise<{ data: { at: Date } }> }

test('POST /api/rpc/<action> avec Bearer et en-tête école, dates reconstruites', async () => {
  let seen: { url: string; init: RequestInit } | undefined
  const client = createRpcClient<Actions>({
    baseUrl: 'http://hub.local:3000',
    getToken: () => 'tok',
    getLocalSchoolId: () => 'school-1',
    fetch: (async (url: string, init: RequestInit) => {
      seen = { url, init }
      return Response.json({ data: { at: '2026-12-13T10:00:00.000Z' } })
    }) as typeof fetch,
  })
  const res = await client.getThingsAction({ id: 'a' })
  assert.equal(seen?.url, 'http://hub.local:3000/api/rpc/getThingsAction')
  const h = seen?.init.headers as Record<string, string>
  assert.equal(h.Authorization, 'Bearer tok')
  assert.equal(h['x-local-school-id'], 'school-1')
  assert.ok(res.data.at instanceof Date)
})

test('un 401 déclenche un seul rafraîchissement puis un nouvel essai', async () => {
  let n = 0
  let refreshed = 0
  const client = createRpcClient<Actions>({
    baseUrl: 'http://h',
    getToken: () => 't',
    refreshSession: async () => (refreshed++, true),
    fetch: (async () => (++n === 1 ? Response.json({ error: 'x' }, { status: 401 }) : Response.json({ data: 1 }))) as typeof fetch,
  })
  assert.deepEqual(await client.getThingsAction({ id: 'a' }), { data: 1 })
  assert.equal(refreshed, 1)
})

test('hôte injoignable : NetworkError', async () => {
  const client = createRpcClient<Actions>({
    baseUrl: 'http://h',
    getToken: () => null,
    fetch: (async () => { throw new TypeError('fetch failed') }) as typeof fetch,
  })
  await assert.rejects(client.getThingsAction({ id: 'a' }), NetworkError)
})

test('reviveDates ignore les chaînes non ISO', () => {
  assert.deepEqual(reviveDates({ a: 'texte', b: ['2026-01-01T00:00:00Z'] }).a, 'texte')
})
