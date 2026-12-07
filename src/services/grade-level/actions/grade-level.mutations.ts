'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { createGradeLevel, deleteGradeLevel, updateGradeLevel } from '../database'
import {
  createGradeLevelSchema,
  removeGradeLevelSchema,
  updateGradeLevelSchema,
  type CreateGradeLevelInput,
  type RemoveGradeLevelInput,
  type UpdateGradeLevelInput,
} from '../validation'

export async function createGradeLevelAction(input: CreateGradeLevelInput) {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createGradeLevelSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await createGradeLevel({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateGradeLevelAction(input: UpdateGradeLevelInput) {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateGradeLevelSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await updateGradeLevel(parsed.output.gradeLevelId, auth.data.schoolId, parsed.output.data) }
  } catch (error) {
    return buildError(error)
  }
}

export async function deleteGradeLevelAction(input: RemoveGradeLevelInput) {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'DELETE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(removeGradeLevelSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await deleteGradeLevel(parsed.output.gradeLevelId, auth.data.schoolId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'DELETE',
      resource: 'GRADE_LEVEL', // AuditLog.resource est une String libre
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
