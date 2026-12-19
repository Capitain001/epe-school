'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { dismissTeacher, registerTeacher } from '@/modules/teacher/manageTeacher'
import { updateTeacher } from '../database'
import {
  createTeacherSchema,
  removeTeacherSchema,
  updateTeacherSchema,
  type CreateTeacherInput,
  type RemoveTeacherInput,
  type UpdateTeacherInput,
} from '../validation'

/** Crée le compte de l'enseignant et le rattache à l'école. Le mot de passe provisoire n'est rendu qu'ici. */
export async function createTeacherAction(input: CreateTeacherInput) {
  const auth = await authAccess({ permission: { resource: 'TEACHER', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createTeacherSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await registerTeacher(auth.data.schoolId, parsed.output)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'CREATE',
      resource: 'TEACHER', // AuditLog.resource est une String libre
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateTeacherAction(input: UpdateTeacherInput) {
  const auth = await authAccess({ permission: { resource: 'TEACHER', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateTeacherSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await updateTeacher(parsed.output.teacherId, auth.data.schoolId, parsed.output.data) }
  } catch (error) {
    return buildError(error)
  }
}

export async function removeTeacherAction(input: RemoveTeacherInput) {
  const auth = await authAccess({ permission: { resource: 'TEACHER', action: 'DELETE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(removeTeacherSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await dismissTeacher(parsed.output.teacherId, auth.data.schoolId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'DELETE',
      resource: 'TEACHER',
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
