import * as v from 'valibot'
import type { ApplyImportBatchData, CancelImportBatchData, ImportRowDecision, PreviewImportBatchData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))

const rowDecisionSchema = v.object({
  student: v.optional(v.picklist(['CREATE', 'READMIT', 'SKIP'] as const)),
  guardian: v.optional(v.picklist(['REUSE', 'NEW'] as const)),
} satisfies Record<keyof ImportRowDecision, unknown>)

export const previewImportBatchSchema = v.object({
  kind: v.picklist(['STUDENTS', 'TEACHERS', 'GUARDIANS', 'GRADES'] as const, 'Type d’import invalide'),
  fileName: v.pipe(v.string(), v.trim(), v.minLength(1, 'Nom de fichier requis'), v.maxLength(255)),
  rows: v.pipe(
    v.array(v.record(v.string(), v.unknown())),
    v.minLength(1, 'Le fichier ne contient aucune ligne'),
    v.maxLength(2000, 'Maximum 2000 lignes par lot'),
  ),
  evaluationId: v.optional(id),
  replaceBatchId: v.optional(id),
} satisfies Record<keyof PreviewImportBatchData, unknown>)

export type PreviewImportBatchInput = v.InferInput<typeof previewImportBatchSchema>
export type PreviewImportBatchOutput = v.InferOutput<typeof previewImportBatchSchema>

export const applyImportBatchSchema = v.object({
  batchId: id,
  skipErrorRows: v.optional(v.boolean()),
  decisions: v.optional(v.record(v.string(), rowDecisionSchema)),
} satisfies Record<keyof ApplyImportBatchData, unknown>)

export type ApplyImportBatchInput = v.InferInput<typeof applyImportBatchSchema>

export const cancelImportBatchSchema = v.object({
  batchId: id,
} satisfies Record<keyof CancelImportBatchData, unknown>)

export type CancelImportBatchInput = v.InferInput<typeof cancelImportBatchSchema>

export const importBatchIdSchema = id
