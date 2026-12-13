// Hub choisi + jeton Bearer. localStorage pour l'instant ; à passer au stockage sécurisé (Stronghold/keyring)
// avant la mise en production.
const KEY = 'epe.session'

// `local` : le hub tourne sur cet appareil (relancé au démarrage de l'application)
export type StoredSession = { hubUrl: string; token: string | null; schoolId: string | null; local?: boolean }

export function normalizeHubUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '')
  return /^https?:\/\//.test(trimmed) ? trimmed : `http://${trimmed}`
}

export function loadSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as StoredSession) : null
  } catch {
    return null
  }
}

export function saveSession(session: StoredSession | null) {
  try {
    if (session) localStorage.setItem(KEY, JSON.stringify(session))
    else localStorage.removeItem(KEY)
  } catch {
    /* stockage indisponible : la session ne survivra pas au redémarrage */
  }
}
