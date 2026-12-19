'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getFeeInstallments, getOverdueInstallments } from '../database'
import { feeInstallmentsFilterSchema, overdueDateFilterSchema } from '../validation'

export async function getFeeInstallmentsAction(studentFeeId?: string) {
  const auth = await authAccess({ permission: { resource: 'FEE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const filter = v.safeParse(feeInstallmentsFilterSchema, studentFeeId)
  if (!filter.success) return { error: filter.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    return { data: await getFeeInstallments(auth.data.schoolId, filter.output) }
  } catch (error) {
    return buildError(error)
  }
}

export async function getOverdueInstallmentsAction(asOfDate?: string) {
  const auth = await authAccess({ permission: { resource: 'FEE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const filter = v.safeParse(overdueDateFilterSchema, asOfDate)
  if (!filter.success) return { error: filter.issues[0]?.message ?? 'Date invalide' }

  try {
    return { data: await getOverdueInstallments(auth.data.schoolId, filter.output) }
  } catch (error) {
    return buildError(error)
  }
}
