'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getTimetableSlots } from '../database'
import { timetableSlotsFilterSchema } from '../validation'

/** Emploi du temps de l'école, ou d'une classe. */
export async function getTimetableSlotsAction(classroomId?: string) {
  const auth = await authAccess({ permission: { resource: 'TIMETABLE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const filter = v.safeParse(timetableSlotsFilterSchema, classroomId)
  if (!filter.success) return { error: filter.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await getTimetableSlots(auth.data.schoolId, filter.output) }
  } catch (error) {
    return buildError(error)
  }
}
