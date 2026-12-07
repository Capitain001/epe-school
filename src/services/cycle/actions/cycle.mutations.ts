'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { createCycle, deleteCycle, updateCycle } from '../database'
import {
  createCycleSchema,
  removeCycleSchema,
  updateCycleSchema,
  type CreateCycleInput,
  type RemoveCycleInput,
  type UpdateCycleInput,
} from '../validation'

export async function createCycleAction(input: CreateCycleInput) {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createCycleSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await createCycle({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateCycleAction(input: UpdateCycleInput) {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateCycleSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await updateCycle(parsed.output.cycleId, auth.data.schoolId, parsed.output.data) }
  } catch (error) {
    return buildError(error)
  }
}

export async function deleteCycleAction(input: RemoveCycleInput) {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'DELETE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(removeCycleSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await deleteCycle(parsed.output.cycleId, auth.data.schoolId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'DELETE',
      resource: 'CYCLE', // AuditLog.resource est une String libre
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
