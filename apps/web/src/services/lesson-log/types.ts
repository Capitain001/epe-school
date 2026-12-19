export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateLessonLogData = Pick<
  Prisma.LessonLogUncheckedCreateInput,
  'slotId' | 'date' | 'content' | 'homework' | 'dueDate' | 'authorId'
>

export type UpdateLessonLogData = Partial<Pick<CreateLessonLogData, 'content' | 'homework' | 'dueDate'>>
