export * from './generated.types'

import type { PeopleImportKind } from '@/modules/import/policy'

export type PreviewImportBatchData = {
  kind: PeopleImportKind
  fileName: string
  rows: Record<string, unknown>[]
}

export type ApplyImportBatchData = {
  batchId: string
}

export type CancelImportBatchData = {
  batchId: string
}
