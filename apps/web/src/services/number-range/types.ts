export * from './generated.types'

import type { NumberSequenceKind } from '@/generated/prisma/client'

export type IssueNumberRangeData = {
  sequence: NumberSequenceKind
  deviceId: string
  size?: number
}

export type ConsumeNumberRangeData = {
  sequence: NumberSequenceKind
  deviceId: string
  autoIssueSize?: number
}
