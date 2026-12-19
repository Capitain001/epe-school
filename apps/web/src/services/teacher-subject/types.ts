export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateTeacherSubjectData = Pick<
  Prisma.TeacherSubjectUncheckedCreateInput,
  'teacherId' | 'subjectId'
>
