'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { createSeries, deleteSeries, updateSeries } from '../database'
import {
  createSeriesSchema,
  removeSeriesSchema,
  updateSeriesSchema,
  type CreateSeriesInput,
  type RemoveSeriesInput,
  type UpdateSeriesInput,
} from '../validation'

export async function createSeriesAction(input: CreateSeriesInput) {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createSeriesSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await createSeries({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateSeriesAction(input: UpdateSeriesInput) {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateSeriesSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await updateSeries(parsed.output.seriesId, auth.data.schoolId, parsed.output.data) }
  } catch (error) {
    return buildError(error)
  }
}

export async function deleteSeriesAction(input: RemoveSeriesInput) {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'DELETE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(removeSeriesSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await deleteSeries(parsed.output.seriesId, auth.data.schoolId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'DELETE',
      resource: 'SERIES', // AuditLog.resource est une String libre
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
