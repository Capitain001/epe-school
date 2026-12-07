'use server'

import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getCycles } from '../database'

export async function getCyclesAction() {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  try {
    return { data: await getCycles(auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}
