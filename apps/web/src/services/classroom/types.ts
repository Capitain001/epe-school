export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateClassroomData = Pick<
  Prisma.ClassroomUncheckedCreateInput,
  | 'academicYearId'
  | 'gradeLevelId'
  | 'seriesId'
  | 'mainTeacherId'
  | 'name'
  | 'maxStudents'
>
export type UpdateClassroomData = Partial<Omit<CreateClassroomData, 'academicYearId'>>
