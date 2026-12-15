export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateTimetableSlotData = Pick<
  Prisma.TimetableSlotUncheckedCreateInput,
  'classroomId' | 'subjectId' | 'teacherId' | 'roomId' | 'dayOfWeek' | 'startTime' | 'endTime'
>
export type UpdateTimetableSlotData = Partial<CreateTimetableSlotData>
