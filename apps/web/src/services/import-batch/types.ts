export * from './generated.types'

import type { SupportedImportKind } from '@/modules/import/policy'

export type PreviewImportBatchData = {
  kind: SupportedImportKind
  fileName: string
  rows: Record<string, unknown>[]
  evaluationId?: string
}

export type ApplyImportBatchData = {
  batchId: string
  skipErrorRows?: boolean
}

export type CancelImportBatchData = {
  batchId: string
}
