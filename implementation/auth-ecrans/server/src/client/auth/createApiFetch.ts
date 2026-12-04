export type ApiFetch = (path: string, init?: RequestInit) => Promise<Response>

type ApiFetchConfig = {
  baseUrl: string // '' sur le web (même origine, cookies)
  getToken?: () => Promise<string | null> // mobile / desktop
  onUnauthorized?: () => void // redemander la connexion, sans effacer la file locale
  fetchImpl?: typeof fetch
}

export function createApiFetch({ baseUrl, getToken, onUnauthorized, fetchImpl }: ApiFetchConfig): ApiFetch {
  return async (path, init = {}) => {
    const headers = new Headers(init.headers)
    const token = await getToken?.()
    if (token) headers.set('authorization', `Bearer ${token}`)
    if (init.body) headers.set('content-type', 'application/json')
    const response = await (fetchImpl ?? fetch)(`${baseUrl}${path}`, { ...init, headers })
    if (response.status === 401) onUnauthorized?.()
    return response
  }
}
