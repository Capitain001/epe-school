import type { EnrollmentStatus } from '@/generated/prisma/browser'

export const ENROLLMENT_STATUS_LABEL: Record<EnrollmentStatus, string> = {
  ACTIVE: 'En cours', // leftAt null
  COMPLETED: 'Terminée',
  TRANSFERRED: 'Changement de classe',
  WITHDRAWN: 'Retirée',
}
