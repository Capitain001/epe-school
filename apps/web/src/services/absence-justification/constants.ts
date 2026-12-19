import type { JustificationStatus } from '@/generated/prisma/browser'

export const JUSTIFICATION_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
] as const satisfies readonly JustificationStatus[]

export const JUSTIFICATION_STATUS_LABELS: Record<JustificationStatus, string> = {
  PENDING: 'En attente',
  APPROVED: 'Approuvée',
  REJECTED: 'Refusée',
}
