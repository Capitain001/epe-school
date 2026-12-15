import 'server-only'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { getActiveUserSchoolRoles } from '@/services/user-school/server'
import { getUserPermissionsInSchool } from '@/services/user-function/server'
import { resolveSchoolAccess, type SchoolAccessOptions } from './resolveSchoolAccess'

export async function authAccess(options: SchoolAccessOptions = {}) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user.id) return { error: 'Non authentifié', status: 401 as const }

  if (session.user.mustChangePassword) return { error: 'Changement de mot de passe requis', status: 403 as const }

  const schoolId = session.session.activeSchoolId
  if (!schoolId) return { error: 'Aucune école active', status: 403 as const }

  const userId = session.user.id
  const roles = await getActiveUserSchoolRoles(schoolId, userId)
  const permissions = options.permission ? await getUserPermissionsInSchool(schoolId, userId) : []

  const access = resolveSchoolAccess(roles, permissions, options)
  if (!access.allowed) return { error: 'Accès refusé', status: 403 as const }

  return {
    data: {
      user: { id: userId },
      schoolId,
      roles,
      isOwnershipScoped: access.isOwnershipScoped,
    },
  }
}
