export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateEvaluationData = Pick<
  Prisma.EvaluationUncheckedCreateInput,
  'classroomId' | 'subjectId' | 'termId' | 'type' | 'title' | 'coefficient' | 'maxScore' | 'heldAt'
>

export type UpdateEvaluationData = Partial<
  Pick<CreateEvaluationData, 'type' | 'title' | 'coefficient' | 'maxScore' | 'heldAt'>
>
