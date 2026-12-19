export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateClassCouncilData = Pick<
  Prisma.ClassCouncilUncheckedCreateInput,
  'classroomId' | 'termId' | 'heldAt' | 'minutes'
>

export type UpdateClassCouncilData = Partial<Pick<CreateClassCouncilData, 'heldAt' | 'minutes'>>
