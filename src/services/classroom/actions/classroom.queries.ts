'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getClassrooms } from '../database'
import { classroomsFilterSchema } from '../validation'

/** Classes de l'école (hors classes retirées), filtrables par année scolaire. */
export async function getClassroomsAction(academicYearId?: string) {
  const auth = await authAccess({ permission: { resource: 'CLASSROOM', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const filter = v.safeParse(classroomsFilterSchema, academicYearId)
  if (!filter.success) return { error: filter.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await getClassrooms(auth.data.schoolId, filter.output) }
  } catch (error) {
    return buildError(error)
  }
}
