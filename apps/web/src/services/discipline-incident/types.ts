export * from './generated.types'

import type { IncidentSeverity } from '@/generated/prisma/client'

export type CreateDisciplineIncidentData = {
  enrollmentId: string
  occurredAt: Date | string
  category: string
  severity: IncidentSeverity
  description: string
}
