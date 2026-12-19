export * from './generated.types'

import type { GuardianRelationship } from '@/generated/prisma/client'

export type CreateGuardianData = {
  firstName: string
  lastName: string
  occupation?: string | null
  studentId: string
  relationship: GuardianRelationship
  isPrimary?: boolean
  isFinancialResponsible?: boolean
  canPickUp?: boolean
  hasLegalCustody?: boolean
}

export type UpdateGuardianData = {
  firstName?: string
  lastName?: string
  occupation?: string | null
}
