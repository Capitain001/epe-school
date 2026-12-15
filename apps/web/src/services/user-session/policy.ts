// Lecture d'une connexion par l'école (règles pures, testables sans base de données).

export type LoginKind = 'FIRST_LOGIN' | 'NEW_DEVICE' | 'LOGIN'
export type SessionState = 'ACTIVE' | 'ENDED' | 'REVOKED'

/** Première connexion du compte, première sur cet appareil (nouvel appareil), ou connexion ordinaire. */
export function classifyLogin(input: { isFirstLoginOfUser: boolean; isFirstOnDevice: boolean }): LoginKind {
  if (input.isFirstLoginOfUser) return 'FIRST_LOGIN'
  if (input.isFirstOnDevice) return 'NEW_DEVICE'
  return 'LOGIN'
}

/**
 * REVOKED : coupée par l'école. Sinon ACTIVE tant que la session d'authentification existe et n'a pas
 * expiré ; une déconnexion, une expiration ou un changement de mot de passe la rend ENDED.
 */
export function resolveSessionState(input: { revokedAt: Date | null; authSessionExpiresAt: Date | null; now: Date }): SessionState {
  if (input.revokedAt) return 'REVOKED'
  if (input.authSessionExpiresAt && input.authSessionExpiresAt > input.now) return 'ACTIVE'
  return 'ENDED'
}
