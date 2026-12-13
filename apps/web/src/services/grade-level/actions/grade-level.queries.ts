'use server'

import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getGradeLevels } from '../database'

export async function getGradeLevelsAction() {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  try {
    return { data: await getGradeLevels(auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}
