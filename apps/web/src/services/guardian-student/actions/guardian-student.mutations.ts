'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { createGuardianStudent, deleteGuardianStudent, updateGuardianStudent } from '../database'
import {
  createGuardianStudentSchema,
  deleteGuardianStudentSchema,
  updateGuardianStudentSchema,
  type CreateGuardianStudentInput,
  type DeleteGuardianStudentInput,
  type UpdateGuardianStudentInput,
} from '../validation'

export async function createGuardianStudentAction(input: CreateGuardianStudentInput) {
  const auth = await authAccess({ permission: { resource: 'GUARDIAN', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createGuardianStudentSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await createGuardianStudent(auth.data.schoolId, parsed.output) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateGuardianStudentAction(input: UpdateGuardianStudentInput) {
  const auth = await authAccess({ permission: { resource: 'GUARDIAN', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateGuardianStudentSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return {
      data: await updateGuardianStudent(parsed.output.guardianStudentId, auth.data.schoolId, parsed.output.data),
    }
  } catch (error) {
    return buildError(error)
  }
}

export async function deleteGuardianStudentAction(input: DeleteGuardianStudentInput) {
  const auth = await authAccess({ permission: { resource: 'GUARDIAN', action: 'DELETE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(deleteGuardianStudentSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await deleteGuardianStudent(parsed.output.guardianStudentId, auth.data.schoolId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'DELETE',
      resource: 'GUARDIAN_STUDENT',
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
