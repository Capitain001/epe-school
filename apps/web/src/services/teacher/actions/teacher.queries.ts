'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import {
  getVacataireHours,
  vacataireHoursQuerySchema,
  type VacataireHoursQueryInput,
} from '@/modules/teacher/vacataireHours'
import { getTeachers } from '../database'

export async function getTeachersAction() {
  const auth = await authAccess({ permission: { resource: 'TEACHER', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  try {
    return { data: await getTeachers(auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}

export async function getVacataireHoursAction(input: VacataireHoursQueryInput) {
  const auth = await authAccess({ permission: { resource: 'TEACHER', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(vacataireHoursQuerySchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Mois invalide' }

  try {
    return { data: await getVacataireHours(auth.data.schoolId, parsed.output) }
  } catch (error) {
    return buildError(error)
  }
}
