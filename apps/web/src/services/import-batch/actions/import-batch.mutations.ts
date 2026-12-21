'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError, validationError } from '@/utils/server/error'
import { applyImportBatch, cancelImportBatch, previewImportBatch } from '@/modules/import/runImport'
import {
  applyImportBatchSchema,
  cancelImportBatchSchema,
  previewImportBatchSchema,
  type ApplyImportBatchInput,
  type CancelImportBatchInput,
  type PreviewImportBatchInput,
} from '../validation'

export async function previewImportBatchAction(input: PreviewImportBatchInput) {
  const auth = await authAccess({ permission: { resource: 'IMPORT', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(previewImportBatchSchema, input)
  if (!parsed.success) return validationError(parsed.issues[0]?.message, 'Données invalides')

  try {
    return { data: await previewImportBatch(auth.data.schoolId, auth.data.user.id, parsed.output) }
  } catch (error) {
    return buildError(error)
  }
}

export async function applyImportBatchAction(input: ApplyImportBatchInput) {
  const auth = await authAccess({ permission: { resource: 'IMPORT', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(applyImportBatchSchema, input)
  if (!parsed.success) return validationError(parsed.issues[0]?.message, 'Données invalides')

  try {
    const data = await applyImportBatch(auth.data.schoolId, parsed.output.batchId, {
      skipErrorRows: parsed.output.skipErrorRows,
      decisions: parsed.output.decisions,
    })
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'CREATE',
      resource: 'IMPORT_BATCH',
      resourceId: data.batchId,
      details: {
        appliedCount: data.appliedCount,
        createdCount: data.createdCount,
        readmittedCount: data.readmittedCount,
        skippedCount: data.skippedCount,
      },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function cancelImportBatchAction(input: CancelImportBatchInput) {
  const auth = await authAccess({ permission: { resource: 'IMPORT', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(cancelImportBatchSchema, input)
  if (!parsed.success) return validationError(parsed.issues[0]?.message, 'Données invalides')

  try {
    return { data: await cancelImportBatch(auth.data.schoolId, parsed.output.batchId) }
  } catch (error) {
    return buildError(error)
  }
}
