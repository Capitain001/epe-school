import type { ReportCardStatus } from '@/generated/prisma/client'

export const REPORT_CARD_STATUSES = [
  'DRAFT',
  'PUBLISHED',
  'REVOKED',
] as const satisfies readonly ReportCardStatus[]

export const REPORT_CARD_STATUS_LABELS: Record<ReportCardStatus, string> = {
  DRAFT: 'Brouillon',
  PUBLISHED: 'Publié',
  REVOKED: 'Révoqué',
}

export const REPORT_CARD_SCHEMA_VERSION = 2 as const
