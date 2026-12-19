'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { createSlotException, deleteSlotException } from '../database'
import {
  createSlotExceptionSchema,
  deleteSlotExceptionSchema,
  type CreateSlotExceptionInput,
  type DeleteSlotExceptionInput,
} from '../validation'

export async function createSlotExceptionAction(input: CreateSlotExceptionInput) {
  const auth = await authAccess({ permission: { resource: 'TIMETABLE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createSlotExceptionSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await createSlotException({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function deleteSlotExceptionAction(input: DeleteSlotExceptionInput) {
  const auth = await authAccess({ permission: { resource: 'TIMETABLE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(deleteSlotExceptionSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await deleteSlotException(parsed.output.slotExceptionId, auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}
