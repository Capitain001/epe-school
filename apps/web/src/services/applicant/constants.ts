import type { ApplicantStatus } from '@/generated/prisma/client'

export const APPLICANT_STATUSES = [
  'APPLIED',
  'WAITLISTED',
  'ADMITTED',
  'REJECTED',
  'WITHDRAWN',
] as const satisfies readonly ApplicantStatus[]

export const APPLICANT_STATUS_LABELS: Record<ApplicantStatus, string> = {
  APPLIED: 'Candidature déposée',
  WAITLISTED: 'Liste d’attente',
  ADMITTED: 'Admis',
  REJECTED: 'Refusé',
  WITHDRAWN: 'Retiré',
}
