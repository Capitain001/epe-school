'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getNumberRanges } from '../database'
import { numberRangesFilterSchema } from '../validation'

export async function getNumberRangesAction(sequence?: 'RECEIPT' | 'MATRICULE') {
  const auth = await authAccess({ roles: ['ADMIN', 'DIRECTOR'] })
  if (!auth.data) return { error: auth.error }

  const filter = v.safeParse(numberRangesFilterSchema, sequence)
  if (!filter.success) return { error: filter.issues[0]?.message ?? 'Séquence invalide' }

  try {
    return { data: await getNumberRanges(auth.data.schoolId, filter.output) }
  } catch (error) {
    return buildError(error)
  }
}
