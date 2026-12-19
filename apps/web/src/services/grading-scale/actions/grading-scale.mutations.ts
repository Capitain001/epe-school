'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { createGradingScale, deleteGradingScale, updateGradingScale } from '../database'
import {
  createGradingScaleSchema,
  deleteGradingScaleSchema,
  updateGradingScaleSchema,
  type CreateGradingScaleInput,
  type DeleteGradingScaleInput,
  type UpdateGradingScaleInput,
} from '../validation'

export async function createGradingScaleAction(input: CreateGradingScaleInput) {
  const auth = await authAccess({ permission: { resource: 'GRADE', action: 'APPROVE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createGradingScaleSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await createGradingScale({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateGradingScaleAction(input: UpdateGradingScaleInput) {
  const auth = await authAccess({ permission: { resource: 'GRADE', action: 'APPROVE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateGradingScaleSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await updateGradingScale(parsed.output.gradingScaleId, auth.data.schoolId, parsed.output.data) }
  } catch (error) {
    return buildError(error)
  }
}

export async function deleteGradingScaleAction(input: DeleteGradingScaleInput) {
  const auth = await authAccess({ permission: { resource: 'GRADE', action: 'APPROVE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(deleteGradingScaleSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await deleteGradingScale(parsed.output.gradingScaleId, auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}
