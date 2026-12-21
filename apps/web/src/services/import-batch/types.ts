export * from './generated.types'

import type { SupportedImportKind } from '@/modules/import/policy'

export type ImportRowDecision = {
  student?: 'CREATE' | 'READMIT' | 'SKIP'
  guardian?: 'REUSE' | 'NEW'
}

export type PreviewImportBatchData = {
  kind: SupportedImportKind
  fileName: string
  rows: Record<string, unknown>[]
  evaluationId?: string
  replaceBatchId?: string
}

export type ApplyImportBatchData = {
  batchId: string
  skipErrorRows?: boolean
  decisions?: Record<string, ImportRowDecision>
}

export type CancelImportBatchData = {
  batchId: string
}
