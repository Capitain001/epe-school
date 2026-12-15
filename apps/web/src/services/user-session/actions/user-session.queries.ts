'use server'

import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getAccountActivity, getRecentLogins } from '@/modules/login-tracking/readActivity'

// Pas de cache : le suivi des connexions doit refléter l'instant.
export async function getRecentLoginsAction() {
  const auth = await authAccess({ permission: { resource: 'USER', action: 'READ' } })
  if (!auth.data) return { error: auth.error }
  try {
    return { data: await getRecentLogins(auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}

export async function getAccountActivityAction() {
  const auth = await authAccess({ permission: { resource: 'USER', action: 'READ' } })
  if (!auth.data) return { error: auth.error }
  try {
    return { data: await getAccountActivity(auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}
