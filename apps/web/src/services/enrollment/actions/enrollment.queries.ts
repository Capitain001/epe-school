'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getEnrollments, getStudentEnrollments } from '../database'

const uuidSchema = v.pipe(v.string(), v.uuid('Identifiant invalide'))
const classroomFilter = v.optional(uuidSchema)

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

export async function getStudentEnrollmentsAction(studentId: string) {
  const auth = await authAccess({ permission: { resource: 'ENROLLMENT', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(uuidSchema, studentId)
  if (!parsed.success) return { error: 'Identifiant invalide' }

  try {
    return { data: await getStudentEnrollments(auth.data.schoolId, parsed.output) }
  } catch (error) {
    return buildError(error)
  }
}
