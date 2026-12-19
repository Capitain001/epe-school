'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { createFeeStructure, removeFeeStructure, updateFeeStructure } from '../database'
import {
  createFeeStructureSchema,
  removeFeeStructureSchema,
  updateFeeStructureSchema,
  type CreateFeeStructureInput,
  type RemoveFeeStructureInput,
  type UpdateFeeStructureInput,
} from '../validation'

export async function createFeeStructureAction(input: CreateFeeStructureInput) {
  const auth = await authAccess({ permission: { resource: 'FEE', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createFeeStructureSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await createFeeStructure({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateFeeStructureAction(input: UpdateFeeStructureInput) {
  const auth = await authAccess({ permission: { resource: 'FEE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateFeeStructureSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await updateFeeStructure(parsed.output.feeStructureId, auth.data.schoolId, parsed.output.data) }
  } catch (error) {
    return buildError(error)
  }
}

export async function removeFeeStructureAction(input: RemoveFeeStructureInput) {
  const auth = await authAccess({ permission: { resource: 'FEE', action: 'DELETE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(removeFeeStructureSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    const data = await removeFeeStructure(parsed.output.feeStructureId, auth.data.schoolId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'DELETE',
      resource: 'FEE_STRUCTURE',
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
