import test from 'node:test'
import assert from 'node:assert/strict'
import { handleRpc, handleRpcPreflight, parseAllowedOrigins, type RpcOptions } from '../src/lib/rpc/handle.ts'

const calls: unknown[] = []
const options = (over: Partial<RpcOptions> = {}): RpcOptions => ({
  registry: {
    echoAction: async (input?: never) => (calls.push(input), { data: input }),
    failAction: async () => ({ error: 'Refusé', code: 'FORBIDDEN' }),
    boomAction: async () => { throw new Error('secret technique') },
    openAction: async () => ({ data: 'public' }),
  },
  publicActions: new Set(['openAction']),
  allowedOrigins: parseAllowedOrigins('https://hub.ecole.test'),
  authenticate: async (r) => r.headers.get('authorization') === 'Bearer ok',
  ...over,
})
const post = (body?: string, headers: Record<string, string> = {}) =>
  new Request('http://x/api/rpc/a', { method: 'POST', body, headers })

test('action inconnue ou héritée de Object : 404', async () => {
  assert.equal((await handleRpc(post(), 'nope', options())).status, 404)
  assert.equal((await handleRpc(post(), 'constructor', options())).status, 404)
})

test('sans session valide : 401, action jamais exécutée', async () => {
  calls.length = 0
  const res = await handleRpc(post('{"a":1}'), 'echoAction', options())
  assert.equal(res.status, 401)
  assert.equal(calls.length, 0)
})

test('action publique accessible sans session', async () => {
  assert.equal((await handleRpc(post(), 'openAction', options())).status, 200)
})

test('entrée JSON transmise telle quelle, corps vide = undefined', async () => {
  calls.length = 0
  const auth = { authorization: 'Bearer ok' }
  const res = await handleRpc(post('{"a":1}', auth), 'echoAction', options())
  assert.deepEqual(await res.json(), { data: { a: 1 } })
  await handleRpc(post(undefined, auth), 'echoAction', options())
  assert.deepEqual(calls, [{ a: 1 }, undefined])
})

test('JSON invalide : 400 ; erreur applicative : 400 ; exception : 500 sans fuite', async () => {
  const auth = { authorization: 'Bearer ok' }
  assert.equal((await handleRpc(post('{', auth), 'echoAction', options())).status, 400)
  assert.equal((await handleRpc(post(undefined, auth), 'failAction', options())).status, 400)
  const boom = await handleRpc(post(undefined, auth), 'boomAction', options())
  assert.equal(boom.status, 500)
  assert.equal(JSON.stringify(await boom.json()).includes('secret'), false)
})

test('CORS : origine Tauri et configurée autorisées, autre refusée', () => {
  const o = options()
  const pre = (origin: string) => handleRpcPreflight(new Request('http://x', { method: 'OPTIONS', headers: { origin } }), o)
  assert.equal(pre('tauri://localhost').headers.get('access-control-allow-origin'), 'tauri://localhost')
  assert.equal(pre('https://hub.ecole.test').status, 204)
  assert.equal(pre('https://evil.test').headers.get('access-control-allow-origin'), null)
})
