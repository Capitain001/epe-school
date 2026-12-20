// Cœur du transport RPC, volontairement sans dépendance Next/Prisma (testable seul).

export type RpcRegistry = Record<string, (input?: never) => Promise<unknown>>

export type RpcOptions = {
  registry: RpcRegistry
  publicActions: ReadonlySet<string>
  allowedOrigins: readonly string[]
  /** Vrai si la requête porte une session valide (Bearer ou cookie). */
  authenticate: (request: Request) => Promise<boolean>
}

const SERVER_ERROR = 'Erreur serveur'

/** Origines propres aux webviews Tauri, toujours autorisées ; le reste vient de RPC_ALLOWED_ORIGINS. */
export const TAURI_ORIGINS = ['tauri://localhost', 'http://tauri.localhost', 'https://tauri.localhost']

export function parseAllowedOrigins(raw: string | undefined): string[] {
  const extra = (raw ?? '').split(',').map((o) => o.trim()).filter(Boolean)
  return [...TAURI_ORIGINS, ...extra]
}

export type CorsConfig = {
  methods?: string
  exposeHeaders?: string
}

export function corsHeaders(
  request: Request,
  allowed: readonly string[],
  config: CorsConfig = {},
): Record<string, string> {
  const origin = request.headers.get('origin')
  if (!origin || !allowed.includes(origin)) return {}
  const headers: Record<string, string> = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, content-type, x-local-school-id, x-device-id, x-device-os, x-device-type, x-device-app',
    'Access-Control-Allow-Methods': config.methods ?? 'POST, OPTIONS',
    Vary: 'Origin',
  }
  if (config.exposeHeaders) headers['Access-Control-Expose-Headers'] = config.exposeHeaders
  return headers
}

function json(body: unknown, status: number, cors: Record<string, string>) {
  return Response.json(body, { status, headers: cors })
}

export function handleRpcPreflight(request: Request, options: Pick<RpcOptions, 'allowedOrigins'>) {
  return new Response(null, { status: 204, headers: corsHeaders(request, options.allowedOrigins) })
}

export async function handleRpc(request: Request, action: string, options: RpcOptions) {
  const cors = corsHeaders(request, options.allowedOrigins)

  // hasOwn : « constructor », « toString »… ne doivent jamais être routables.
  if (!Object.hasOwn(options.registry, action)) return json({ error: 'Action inconnue', code: 'NOT_FOUND' }, 404, cors)

  if (!options.publicActions.has(action) && !(await options.authenticate(request))) {
    return json({ error: 'Non authentifié', code: 'UNAUTHORIZED' }, 401, cors)
  }

  let input: unknown
  const text = await request.text()
  if (text.length > 0) {
    try {
      input = JSON.parse(text)
    } catch {
      return json({ error: 'JSON invalide', code: 'BAD_REQUEST' }, 400, cors)
    }
  }

  try {
    const result = await options.registry[action](input as never)
    const failed = !!result && typeof result === 'object' && 'error' in result
    return json(result ?? null, failed ? 400 : 200, cors)
  } catch (error) {
    console.error('rpc', action, error)
    return json({ error: SERVER_ERROR, code: 'SERVER' }, 500, cors)
  }
}
