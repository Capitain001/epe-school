'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { createLessonLog, deleteLessonLog, updateLessonLog } from '../database'
import {
  createLessonLogSchema,
  deleteLessonLogSchema,
  updateLessonLogSchema,
  type CreateLessonLogInput,
  type DeleteLessonLogInput,
  type UpdateLessonLogInput,
} from '../validation'

export async function createLessonLogAction(input: CreateLessonLogInput) {
  const auth = await authAccess({ permission: { resource: 'TIMETABLE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createLessonLogSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await createLessonLog({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateLessonLogAction(input: UpdateLessonLogInput) {
  const auth = await authAccess({ permission: { resource: 'TIMETABLE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateLessonLogSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await updateLessonLog(parsed.output.lessonLogId, auth.data.schoolId, parsed.output.data) }
  } catch (error) {
    return buildError(error)
  }
}

export async function deleteLessonLogAction(input: DeleteLessonLogInput) {
  const auth = await authAccess({ permission: { resource: 'TIMETABLE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(deleteLessonLogSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await deleteLessonLog(parsed.output.lessonLogId, auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}
