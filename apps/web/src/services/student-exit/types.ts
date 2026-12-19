export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateStudentExitData = Pick<
  Prisma.StudentExitUncheckedCreateInput,
  'studentId' | 'reason' | 'exitDate' | 'destinationSchool' | 'note'
>
