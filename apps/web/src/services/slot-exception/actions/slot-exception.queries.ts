'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getSlotExceptions } from '../database'
import { slotExceptionsFilterSchema } from '../validation'

export async function getSlotExceptionsAction(classroomId?: string) {
  const auth = await authAccess({ permission: { resource: 'TIMETABLE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const filter = v.safeParse(slotExceptionsFilterSchema, classroomId)
  if (!filter.success) return { error: filter.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await getSlotExceptions(auth.data.schoolId, filter.output) }
  } catch (error) {
    return buildError(error)
  }
}
