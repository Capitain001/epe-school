'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getAbsenceJustifications } from '../database'
import { absenceJustificationsFilterSchema } from '../validation'

export async function getAbsenceJustificationsAction(status?: 'PENDING' | 'APPROVED' | 'REJECTED') {
  const auth = await authAccess({ permission: { resource: 'ATTENDANCE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const filter = v.safeParse(absenceJustificationsFilterSchema, status)
  if (!filter.success) return { error: filter.issues[0]?.message ?? 'Statut invalide' }

  try {
    return { data: await getAbsenceJustifications(auth.data.schoolId, filter.output) }
  } catch (error) {
    return buildError(error)
  }
}
