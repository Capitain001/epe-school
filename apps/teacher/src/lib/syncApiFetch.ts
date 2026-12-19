// fetch des routes de synchro : adresse du hub + jeton Bearer ;
// en cas d'erreur réseau, tente une reconnexion silencieuse vérifiée par Ed25519 (D13/D14).
import type { ApiFetch } from '@epe/local-db'

type SyncApiFetchOptions = {
  hubUrl: string
  token: string
  fetch: typeof fetch
  onExpired: () => void
  /** Appelé si le hub mémorisé est injoignable : renvoie la nouvelle URL vérifiée ou null. */
  onReconnect?: () => Promise<string | null>
}

export function createSyncApiFetch({
  hubUrl,
  token,
  fetch,
  onExpired,
  onReconnect,
}: SyncApiFetchOptions): ApiFetch {
  let currentUrl = hubUrl

  async function doFetch(url: string, path: string, init?: RequestInit) {
    const headers = new Headers(init?.headers)
    headers.set('Authorization', `Bearer ${token}`)
    const res = await fetch(`${url}${path}`, { ...init, headers })
    if (res.status === 401) onExpired()
    return res
  }

  return async (path, init) => {
    try {
      return await doFetch(currentUrl, path, init)
    } catch (error) {
      if (!onReconnect) throw error
      const nextUrl = await onReconnect().catch(() => null)
      if (!nextUrl || nextUrl === currentUrl) throw error
      currentUrl = nextUrl
      return doFetch(currentUrl, path, init)
    }
  }
}
