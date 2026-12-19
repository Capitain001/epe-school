export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateSlotExceptionData = Pick<
  Prisma.SlotExceptionUncheckedCreateInput,
  'slotId' | 'date' | 'kind' | 'substituteTeacherId' | 'roomId' | 'periodId' | 'reason'
>
