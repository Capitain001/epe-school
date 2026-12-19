'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getGuardianStudents } from '../database'
import { guardianStudentsFilterSchema } from '../validation'

export async function getGuardianStudentsAction(studentId?: string) {
  const auth = await authAccess({ permission: { resource: 'GUARDIAN', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const filter = v.safeParse(guardianStudentsFilterSchema, studentId)
  if (!filter.success) return { error: filter.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await getGuardianStudents(auth.data.schoolId, filter.output) }
  } catch (error) {
    return buildError(error)
  }
}
