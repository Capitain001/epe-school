import type { UserRole } from '@/generated/prisma/client'

// PARENT / STUDENT : plus tard, ils exigent le rattachement aux élèves.
export const INVITABLE_ROLES = ['ADMIN', 'DIRECTOR', 'PERSONNEL', 'TEACHER'] as const satisfies readonly UserRole[]
export type InvitableRole = (typeof INVITABLE_ROLES)[number]

/** Empêche l'élévation de privilège par invitation. */
export function canInviteRole(inviterRoles: UserRole[], invitedRole: InvitableRole) {
  if (inviterRoles.includes('ADMIN')) return true
  if (inviterRoles.includes('DIRECTOR')) return invitedRole !== 'ADMIN'
  return invitedRole === 'TEACHER'
}

export function buildInvitationExpiryDate(now = new Date(), validDays = 7) {
  return new Date(now.getTime() + validDays * 86_400_000)
}

export function buildInvitationUrl(baseUrl: string, token: string) {
  return new URL(`/invitation/${token}`, baseUrl).toString()
}
