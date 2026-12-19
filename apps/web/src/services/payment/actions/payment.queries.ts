'use server'

import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getPayments } from '../database'

export async function getPaymentsAction() {
  const auth = await authAccess({ permission: { resource: 'PAYMENT', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  try {
    return { data: await getPayments(auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}
