// Présentation des comptes et connexions de l'écran Accès (fonctions pures, testables sans interface).

export type LoginKindCode = 'FIRST_LOGIN' | 'NEW_DEVICE' | 'LOGIN'

export const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Administrateur',
  DIRECTOR: 'Direction',
  PERSONNEL: 'Personnel',
  TEACHER: 'Enseignant',
  PARENT: 'Parent',
  STUDENT: 'Élève',
}

export const LOGIN_KIND_LABELS: Record<LoginKindCode, string> = {
  FIRST_LOGIN: 'Première connexion',
  NEW_DEVICE: 'Nouvel appareil',
  LOGIN: 'Connexion',
}

export const DEVICE_TYPE_LABELS: Record<string, string> = {
  DESKTOP: 'Ordinateur',
  MOBILE: 'Téléphone',
  TABLET: 'Tablette',
  UNKNOWN: 'Appareil',
}

const REVOKE_REASON_LABELS: Record<string, string> = {
  ADMIN_REVOKED: 'par l’école',
  PASSWORD_CHANGE: 'mot de passe changé',
  USER_LOGOUT: 'déconnexion',
}

/** Rôles non bloquables depuis cet écran (le serveur le refuse aussi). */
const UNBLOCKABLE_ROLES = ['ADMIN', 'DIRECTOR']

export const hasUnblockableRole = (roles: string[]) => roles.some((role) => UNBLOCKABLE_ROLES.includes(role))

export const describeRoles = (roles: string[]) => roles.map((role) => ROLE_LABELS[role] ?? role).join(', ')

export function describePerson(user: { firstName: string | null; lastName: string | null; email: string | null }) {
  return [user.lastName, user.firstName].filter(Boolean).join(' ') || user.email || 'Sans nom'
}

export function describeSessionState(state: 'ACTIVE' | 'ENDED' | 'REVOKED', revokedReason: string | null) {
  if (state === 'ACTIVE') return 'En cours'
  if (state === 'ENDED') return 'Terminée'
  return `Coupée${revokedReason ? ` (${REVOKE_REASON_LABELS[revokedReason] ?? revokedReason})` : ''}`
}

/** « Ordinateur · Windows · Chrome », sans les parties inconnues. */
export function describeDevice(device: { type: string; os: string | null; browser: string | null }) {
  return [DEVICE_TYPE_LABELS[device.type] ?? DEVICE_TYPE_LABELS.UNKNOWN, device.os, device.browser].filter(Boolean).join(' · ')
}

export const buildMemberConfirmKey = (userId: string) => `member-${userId}`
