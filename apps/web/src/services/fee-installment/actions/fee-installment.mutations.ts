'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { setFeeInstallments } from '../database'
import { setFeeInstallmentsSchema, type SetFeeInstallmentsInput } from '../validation'

export async function setFeeInstallmentsAction(input: SetFeeInstallmentsInput) {
  const auth = await authAccess({ permission: { resource: 'FEE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(setFeeInstallmentsSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await setFeeInstallments(auth.data.schoolId, parsed.output) }
  } catch (error) {
    return buildError(error)
  }
}
