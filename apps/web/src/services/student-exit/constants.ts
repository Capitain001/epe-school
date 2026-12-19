import type { StudentExitReason } from '@/generated/prisma/client'

export const STUDENT_EXIT_REASONS = [
  'TRANSFER',
  'WITHDRAWAL',
  'GRADUATION',
  'EXCLUSION',
  'OTHER',
] as const satisfies readonly StudentExitReason[]

export const STUDENT_EXIT_REASON_LABELS: Record<StudentExitReason, string> = {
  TRANSFER: 'Transfert',
  WITHDRAWAL: 'Retrait / Abandon',
  GRADUATION: 'Fin de cycle',
  EXCLUSION: 'Exclusion',
  OTHER: 'Autre',
}
