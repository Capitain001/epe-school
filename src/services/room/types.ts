export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateRoomData = Pick<
  Prisma.RoomUncheckedCreateInput,
  'name' | 'capacity'
>
export type UpdateRoomData = Partial<CreateRoomData>
