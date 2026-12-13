import { LOCAL_SCHOOL_HEADER, type ApiClientOf } from '@epe/types'

/** Échec réseau (hôte injoignable, hors ligne) : l'appelant bascule alors sur l'outbox locale. */
export class NetworkError extends Error {
  constructor(message = 'Hôte injoignable') {
    super(message)
    this.name = 'NetworkError'
  }
}

export type RpcClientOptions = {
  /** URL de base du backend (hub LAN ou cloud), sans slash final. */
  baseUrl: string
  /** Jeton Bearer courant (Better Auth). */
  getToken: () => string | null | Promise<string | null>
  /** Appelé après un 401 : renvoie true si la session a été rafraîchie (un seul nouvel essai). */
  refreshSession?: () => Promise<boolean>
  /** École de la base locale, envoyée en en-tête pour détecter un changement d'école. */
  getLocalSchoolId?: () => string | null
  fetch?: typeof fetch
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/

/** JSON transmet les dates en chaînes : on reconstruit les dates ISO UTC reconnues. */
export function reviveDates<T>(value: T): T {
  if (typeof value === 'string') return (ISO_DATE.test(value) ? new Date(value) : value) as T
  if (Array.isArray(value)) return value.map(reviveDates) as T
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) out[k] = reviveDates(v)
    return out as T
  }
  return value
}

type Failure = { error: string; code?: string }

export function createRpcClient<A extends Record<string, (...args: never[]) => Promise<unknown>>>(
  options: RpcClientOptions,
): ApiClientOf<A> {
  const doFetch = options.fetch ?? fetch

  async function call(action: string, input: unknown, retried = false): Promise<unknown> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    const token = await options.getToken()
    if (token) headers.Authorization = `Bearer ${token}`
    const schoolId = options.getLocalSchoolId?.()
    if (schoolId) headers[LOCAL_SCHOOL_HEADER] = schoolId

    let response: Response
    try {
      response = await doFetch(`${options.baseUrl}/api/rpc/${encodeURIComponent(action)}`, {
        method: 'POST',
        headers,
        body: input === undefined ? undefined : JSON.stringify(input),
      })
    } catch {
      throw new NetworkError()
    }

    if (response.status === 401 && !retried && options.refreshSession) {
      if (await options.refreshSession()) return call(action, input, true)
    }

    const body = (await response.json().catch(() => null)) as unknown
    if (body && typeof body === 'object') return reviveDates(body)
    const failure: Failure = { error: `Réponse invalide (${response.status})` }
    return failure
  }

  return new Proxy({} as ApiClientOf<A>, {
    get: (_target, name) =>
      typeof name === 'string' ? (input?: unknown) => call(name, input) : undefined,
  })
}
