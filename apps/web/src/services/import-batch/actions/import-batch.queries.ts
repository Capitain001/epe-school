'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError, validationError } from '@/utils/server/error'
import { getImportBatch, getImportBatches } from '../database'
import { importBatchIdSchema } from '../validation'

export async function getImportBatchesAction() {
  const auth = await authAccess({ permission: { resource: 'IMPORT', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  try {
    return { data: await getImportBatches(auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}

export async function getImportBatchAction(batchId: string) {
  const auth = await authAccess({ permission: { resource: 'IMPORT', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(importBatchIdSchema, batchId)
  if (!parsed.success) return validationError(parsed.issues[0]?.message, 'Identifiant invalide')

  try {
    return { data: await getImportBatch(parsed.output, auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}
