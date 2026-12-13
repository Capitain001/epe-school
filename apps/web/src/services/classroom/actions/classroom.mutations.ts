'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { createClassroom, getClassroom, removeClassroom, updateClassroom } from '../database'
import { canRemoveClassroom } from '../policy'
import {
  createClassroomSchema,
  removeClassroomSchema,
  updateClassroomSchema,
  type CreateClassroomInput,
  type RemoveClassroomInput,
  type UpdateClassroomInput,
} from '../validation'

export async function createClassroomAction(input: CreateClassroomInput) {
  const auth = await authAccess({ permission: { resource: 'CLASSROOM', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createClassroomSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await createClassroom({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateClassroomAction(input: UpdateClassroomInput) {
  const auth = await authAccess({ permission: { resource: 'CLASSROOM', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateClassroomSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await updateClassroom(parsed.output.classroomId, auth.data.schoolId, parsed.output.data) }
  } catch (error) {
    return buildError(error)
  }
}

export async function removeClassroomAction(input: RemoveClassroomInput) {
  const auth = await authAccess({ permission: { resource: 'CLASSROOM', action: 'DELETE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(removeClassroomSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const current = await getClassroom(parsed.output.classroomId, auth.data.schoolId)
    if (!current) return { error: 'Classe introuvable' }
    if (!canRemoveClassroom(current._count.enrollments)) {
      return { error: 'Impossible de retirer une classe qui contient des élèves inscrits' }
    }

    const data = await removeClassroom(parsed.output.classroomId, auth.data.schoolId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'DELETE',
      resource: 'CLASSROOM', // AuditLog.resource est une String libre
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
