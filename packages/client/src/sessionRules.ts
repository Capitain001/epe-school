// Règles pures de la session : ce qui est écrit sur le disque, ce qui est relu, quand arrêter le hub.

// `local` : le hub tourne sur cet appareil (relancé au démarrage de l'application)
export type StoredSession = {
  hubUrl: string
  /** Identité persistante du hub (D13/D14 : reconnexion automatique si l'IP change). */
  hubId?: string
  /** Clé publique Ed25519 du hub (hex 64 chars) vérifiée avant tout envoi de jeton. */
  hubPublicKeyHex?: string
  token: string | null
  schoolId: string | null
  userId?: string
  local?: boolean
  /** Nom de l'école active, pour l'affichage seulement. */
  schoolName?: string
}

/** Partie de la session écrite en clair : jamais le jeton. */
export type PersistedSession = Omit<StoredSession, 'token'>

export function toPersistedSession({
  hubUrl,
  hubId,
  hubPublicKeyHex,
  schoolId,
  userId,
  local,
  schoolName,
}: StoredSession): PersistedSession {
  return { hubUrl, hubId, hubPublicKeyHex, schoolId, userId, local, schoolName }
}

/**
 * Sans jeton (coffre vide ou indisponible) ou sans compte connu, l'école active est oubliée :
 * il faut se reconnecter. Le compte désigne la base locale, lisible hors ligne.
 */
export function restoreSession(raw: string | null, token: string | null): StoredSession | null {
  if (!raw) return null
  try {
    const { hubUrl, hubId, hubPublicKeyHex, schoolId, userId, local, schoolName } = JSON.parse(raw) as Partial<PersistedSession>
    if (!hubUrl) return null
    const active = !!token && !!userId
    return {
      hubUrl,
      ...(hubId ? { hubId } : {}),
      ...(hubPublicKeyHex ? { hubPublicKeyHex } : {}),
      userId,
      local,
      token,
      schoolId: active ? (schoolId ?? null) : null,
      ...(active && schoolName ? { schoolName } : {}),
    }
  } catch {
    return null
  }
}

/** Le hub de cet appareil s'arrête quand on le quitte pour un autre serveur (pas à la déconnexion). */
export function shouldStopLocalHub(previous: StoredSession | null, next: StoredSession | null): boolean {
  return !!previous?.local && !next?.local
}
