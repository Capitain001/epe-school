import type { GradeStatus } from '@/generated/prisma/client'

export const GRADE_STATUSES = [
  'GRADED',
  'ABSENT',
  'EXCUSED',
  'NOT_GRADED',
] as const satisfies readonly GradeStatus[]

export const GRADE_STATUS_LABELS: Record<GradeStatus, string> = {
  GRADED: 'Noté',
  ABSENT: 'Absent',
  EXCUSED: 'Excusé',
  NOT_GRADED: 'Non noté',
}
