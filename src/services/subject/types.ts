export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateSubjectData = Pick<
  Prisma.SubjectUncheckedCreateInput,
  'name' | 'code' | 'isOptional'
>
export type UpdateSubjectData = Partial<CreateSubjectData>
