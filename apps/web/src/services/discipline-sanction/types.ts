export * from './generated.types'

import type { SanctionType } from '@/generated/prisma/client'

export type CreateDisciplineSanctionData = {
  incidentId: string
  type: SanctionType
  startDate?: Date | string | null
  endDate?: Date | string | null
  note?: string | null
}
