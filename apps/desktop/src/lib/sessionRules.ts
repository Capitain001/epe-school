// Règles pures de la session : ce qui est écrit sur le disque, ce qui est relu, quand arrêter le hub.

// `local` : le hub tourne sur cet appareil (relancé au démarrage de l'application)
export type StoredSession = { hubUrl: string; token: string | null; schoolId: string | null; local?: boolean }

/** Partie de la session écrite en clair : jamais le jeton. */
export type PersistedSession = Omit<StoredSession, 'token'>

export function toPersistedSession({ hubUrl, schoolId, local }: StoredSession): PersistedSession {
  return { hubUrl, schoolId, local }
}

/** Sans jeton (coffre vide ou indisponible), l'école active est oubliée : il faut se reconnecter. */
export function restoreSession(raw: string | null, token: string | null): StoredSession | null {
  if (!raw) return null
  try {
    const { hubUrl, schoolId, local } = JSON.parse(raw) as Partial<PersistedSession>
    if (!hubUrl) return null
    return { hubUrl, local, token, schoolId: token ? (schoolId ?? null) : null }
  } catch {
    return null
  }
}

/** Le hub de cet appareil s'arrête quand on le quitte pour un autre serveur (pas à la déconnexion). */
export function shouldStopLocalHub(previous: StoredSession | null, next: StoredSession | null): boolean {
  return !!previous?.local && !next?.local
}
