import type { PermissionAction, PermissionResource, UserRole } from '@/generated/prisma/client'

export type RequiredPermission = { resource: PermissionResource; action: PermissionAction }

export type SchoolAccessOptions = {
  permission?: RequiredPermission
  roles?: UserRole[]
  /** Rôles admis sans permission, MAIS dont database/ doit filtrer la propriété. */
  ownershipRoles?: UserRole[]
}

/** Règle pure : ADMIN/DIRECTOR > permission ou rôle > propriété filtrée. */
export function resolveSchoolAccess(
  userRoles: UserRole[],
  grantedPermissions: RequiredPermission[],
  { permission, roles, ownershipRoles }: SchoolAccessOptions,
) {
  if (userRoles.length === 0) return { allowed: false as const }
  if (userRoles.some((role) => role === 'ADMIN' || role === 'DIRECTOR')) {
    return { allowed: true as const, isOwnershipScoped: false }
  }

  const matchesRoles = !roles || userRoles.some((role) => roles.includes(role))
  const matchesPermission =
    !permission ||
    grantedPermissions.some((p) => p.resource === permission.resource && p.action === permission.action)

  const hasUnscopedGrant = permission ? matchesPermission : !ownershipRoles?.length
  if (matchesRoles && hasUnscopedGrant) return { allowed: true as const, isOwnershipScoped: false }
  if (matchesRoles && userRoles.some((role) => ownershipRoles?.includes(role))) {
    return { allowed: true as const, isOwnershipScoped: true }
  }
  return { allowed: false as const }
}
