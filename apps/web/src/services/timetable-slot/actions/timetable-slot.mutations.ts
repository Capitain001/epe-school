'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { createTimetableSlot, removeTimetableSlot, updateTimetableSlot } from '../database'
import {
  createTimetableSlotSchema,
  removeTimetableSlotSchema,
  updateTimetableSlotSchema,
  type CreateTimetableSlotInput,
  type RemoveTimetableSlotInput,
  type UpdateTimetableSlotInput,
} from '../validation'

export async function createTimetableSlotAction(input: CreateTimetableSlotInput) {
  const auth = await authAccess({ permission: { resource: 'TIMETABLE', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createTimetableSlotSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await createTimetableSlot({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateTimetableSlotAction(input: UpdateTimetableSlotInput) {
  const auth = await authAccess({ permission: { resource: 'TIMETABLE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateTimetableSlotSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await updateTimetableSlot(parsed.output.slotId, auth.data.schoolId, parsed.output.data) }
  } catch (error) {
    return buildError(error)
  }
}

// Droit UPDATE (et non DELETE) : la fonction « Scolarité » n'a pas DELETE sur TIMETABLE, et retirer un
// créneau est la correction courante de l'emploi du temps.
export async function removeTimetableSlotAction(input: RemoveTimetableSlotInput) {
  const auth = await authAccess({ permission: { resource: 'TIMETABLE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(removeTimetableSlotSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await removeTimetableSlot(parsed.output.slotId, auth.data.schoolId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'DELETE',
      resource: 'TIMETABLE_SLOT',
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
