'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getLessonLogs } from '../database'
import { lessonLogsFilterSchema } from '../validation'

export async function getLessonLogsAction(classroomId?: string) {
  const auth = await authAccess({ permission: { resource: 'TIMETABLE', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const filter = v.safeParse(lessonLogsFilterSchema, classroomId)
  if (!filter.success) return { error: filter.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await getLessonLogs(auth.data.schoolId, filter.output) }
  } catch (error) {
    return buildError(error)
  }
}
