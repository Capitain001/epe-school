'use server'

import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getDiscountPolicies } from '../database'

export async function getDiscountPoliciesAction() {
  const auth = await authAccess({ permission: { resource: 'DISCOUNT', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  try {
    return { data: await getDiscountPolicies(auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}
