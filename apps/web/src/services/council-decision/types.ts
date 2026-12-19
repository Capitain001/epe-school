export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type SaveCouncilDecisionData = Pick<
  Prisma.CouncilDecisionUncheckedCreateInput,
  'councilId' | 'enrollmentId' | 'distinction' | 'appreciation'
>
