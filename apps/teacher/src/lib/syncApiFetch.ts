// fetch des routes de synchro : adresse du hub + jeton Bearer ; un 401 signale une session expirée.
import type { ApiFetch } from '@epe/local-db'

type SyncApiFetchOptions = { hubUrl: string; token: string; fetch: typeof fetch; onExpired: () => void }

export function createSyncApiFetch({ hubUrl, token, fetch, onExpired }: SyncApiFetchOptions): ApiFetch {
  return async (path, init) => {
    const headers = new Headers(init?.headers)
    headers.set('Authorization', `Bearer ${token}`)
    const res = await fetch(`${hubUrl}${path}`, { ...init, headers })
    if (res.status === 401) onExpired()
    return res
  }
}
