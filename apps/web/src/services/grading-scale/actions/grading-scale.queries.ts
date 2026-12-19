'use server'

import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getGradingScales } from '../database'

export async function getGradingScalesAction() {
  const auth = await authAccess({ permission: { resource: 'GRADE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  try {
    return { data: await getGradingScales(auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}
