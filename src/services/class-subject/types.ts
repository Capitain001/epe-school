export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateClassSubjectData = Pick<
  Prisma.ClassSubjectUncheckedCreateInput,
  | 'classroomId'
  | 'subjectId'
  | 'teacherId'
  | 'coefficient'
  | 'hoursPerWeek'
>
export type UpdateClassSubjectData = Partial<Omit<CreateClassSubjectData, 'classroomId' | 'subjectId'>>
