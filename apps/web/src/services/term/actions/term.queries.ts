'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getTerms } from '../database'
import { termsFilterSchema } from '../validation'

/** Périodes de l'école, filtrables par année scolaire. */
export async function getTermsAction(academicYearId?: string) {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const filter = v.safeParse(termsFilterSchema, academicYearId)
  if (!filter.success) return { error: filter.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await getTerms(auth.data.schoolId, filter.output) }
  } catch (error) {
    return buildError(error)
  }
}
