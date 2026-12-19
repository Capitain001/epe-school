export * from './generated.types'

import type { GradeStatus } from '@/generated/prisma/client'

export type SaveGradeData = {
  evaluationId: string
  enrollmentId: string
  status: GradeStatus
  score?: number | null
  remark?: string | null
}
