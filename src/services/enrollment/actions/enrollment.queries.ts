'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getEnrollments } from '../database'

const classroomFilter = v.optional(v.pipe(v.string(), v.uuid('Identifiant invalide')))

export async function getEnrollmentsAction(classroomId?: string) {
  const auth = await authAccess({ permission: { resource: 'ENROLLMENT', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const filter = v.safeParse(classroomFilter, classroomId)
  if (!filter.success) return { error: 'Identifiant invalide' }

  try {
    return { data: await getEnrollments(auth.data.schoolId, filter.output) }
  } catch (error) {
    return buildError(error)
  }
}
