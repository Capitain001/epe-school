export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateGuardianStudentData = Pick<
  Prisma.GuardianStudentUncheckedCreateInput,
  | 'guardianId'
  | 'studentId'
  | 'relationship'
  | 'isPrimary'
  | 'isFinancialResponsible'
  | 'canPickUp'
  | 'hasLegalCustody'
  | 'livesWith'
  | 'emergencyOrder'
>

export type UpdateGuardianStudentData = Partial<
  Omit<CreateGuardianStudentData, 'guardianId' | 'studentId'>
>
