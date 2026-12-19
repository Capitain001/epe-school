'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getStudentFees } from '../database'
import { studentFeesFilterSchema, type StudentFeesFilterInput } from '../validation'

export async function getStudentFeesAction(filter?: StudentFeesFilterInput) {
  const auth = await authAccess({ permission: { resource: 'FEE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(studentFeesFilterSchema, filter)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Filtre invalide' }

  try {
    return { data: await getStudentFees(auth.data.schoolId, parsed.output) }
  } catch (error) {
    return buildError(error)
  }
}
