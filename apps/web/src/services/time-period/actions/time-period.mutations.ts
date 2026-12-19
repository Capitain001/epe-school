'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { createTimePeriod, deleteTimePeriod, updateTimePeriod } from '../database'
import {
  createTimePeriodSchema,
  deleteTimePeriodSchema,
  updateTimePeriodSchema,
  type CreateTimePeriodInput,
  type DeleteTimePeriodInput,
  type UpdateTimePeriodInput,
} from '../validation'

export async function createTimePeriodAction(input: CreateTimePeriodInput) {
  const auth = await authAccess({ permission: { resource: 'TIMETABLE', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createTimePeriodSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await createTimePeriod({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateTimePeriodAction(input: UpdateTimePeriodInput) {
  const auth = await authAccess({ permission: { resource: 'TIMETABLE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateTimePeriodSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await updateTimePeriod(parsed.output.timePeriodId, auth.data.schoolId, parsed.output.data) }
  } catch (error) {
    return buildError(error)
  }
}

export async function deleteTimePeriodAction(input: DeleteTimePeriodInput) {
  const auth = await authAccess({ permission: { resource: 'TIMETABLE', action: 'DELETE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(deleteTimePeriodSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await deleteTimePeriod(parsed.output.timePeriodId, auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}
