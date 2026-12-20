import test from 'node:test'
import assert from 'node:assert/strict'
import { handleRpc, handleRpcPreflight, parseAllowedOrigins, type RpcOptions } from '../src/lib/rpc/handle.ts'
import { handleCorsPreflight, withCorsHeaders } from '../src/lib/cors.ts'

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

test('CORS auth/sync : preflight et expose-headers pour origine dev configurée', () => {
  const previous = process.env.RPC_ALLOWED_ORIGINS
  process.env.RPC_ALLOWED_ORIGINS = 'http://localhost:1420'
  try {
    const cors = { methods: 'GET, POST, OPTIONS', exposeHeaders: 'set-auth-token' }
    const preflight = handleCorsPreflight(
      new Request('http://x/api/auth/sign-in/email', { method: 'OPTIONS', headers: { origin: 'http://localhost:1420' } }),
      cors,
    )
    assert.equal(preflight.status, 204)
    assert.equal(preflight.headers.get('access-control-allow-origin'), 'http://localhost:1420')
    assert.equal(preflight.headers.get('access-control-expose-headers'), 'set-auth-token')

    const allowed = withCorsHeaders(
      new Request('http://x/api/auth/sign-in/email', { method: 'POST', headers: { origin: 'http://localhost:1420' } }),
      Response.json({ ok: true }, { headers: { 'set-auth-token': 'tok' } }),
      cors,
    )
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://localhost:1420')
    assert.equal(allowed.headers.get('access-control-expose-headers'), 'set-auth-token')
    assert.equal(allowed.headers.get('set-auth-token'), 'tok')

    const blocked = withCorsHeaders(
      new Request('http://x/api/auth/sign-in/email', { method: 'POST', headers: { origin: 'https://evil.test' } }),
      Response.json({ ok: true }),
      cors,
    )
    assert.equal(blocked.headers.get('access-control-allow-origin'), null)
  } finally {
    if (previous === undefined) delete process.env.RPC_ALLOWED_ORIGINS
    else process.env.RPC_ALLOWED_ORIGINS = previous
  }
})

test('les refus du transport portent un code stable ; l’exception ne fuit que le code SERVER', async () => {
  const auth = { authorization: 'Bearer ok' }
  assert.equal(((await (await handleRpc(post(), 'nope', options())).json()) as { code: string }).code, 'NOT_FOUND')
  assert.equal(((await (await handleRpc(post('{}'), 'echoAction', options())).json()) as { code: string }).code, 'UNAUTHORIZED')
  assert.equal(((await (await handleRpc(post('{', auth), 'echoAction', options())).json()) as { code: string }).code, 'BAD_REQUEST')
  const boom = (await (await handleRpc(post(undefined, auth), 'boomAction', options())).json()) as { code: string; error: string }
  assert.equal(boom.code, 'SERVER')
  assert.equal(boom.error.includes('secret'), false)
})
