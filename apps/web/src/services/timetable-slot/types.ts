export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateTimetableSlotData = Pick<
  Prisma.TimetableSlotUncheckedCreateInput,
  'classroomId' | 'subjectId' | 'teacherId' | 'roomId' | 'dayOfWeek' | 'periodId'
>
export type UpdateTimetableSlotData = Partial<CreateTimetableSlotData>
