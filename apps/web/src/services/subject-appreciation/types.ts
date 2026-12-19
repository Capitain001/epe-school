export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type SaveSubjectAppreciationData = Pick<
  Prisma.SubjectAppreciationUncheckedCreateInput,
  'enrollmentId' | 'subjectId' | 'termId' | 'authorId' | 'text'
>
