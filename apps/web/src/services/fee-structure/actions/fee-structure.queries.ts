'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getFeeStructures } from '../database'
import { feeStructuresFilterSchema } from '../validation'

export async function getFeeStructuresAction(academicYearId?: string) {
  const auth = await authAccess({ permission: { resource: 'FEE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const filter = v.safeParse(feeStructuresFilterSchema, academicYearId)
  if (!filter.success) return { error: filter.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    return { data: await getFeeStructures(auth.data.schoolId, filter.output) }
  } catch (error) {
    return buildError(error)
  }
}
