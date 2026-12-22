export * from './generated.types'

import type { GuardianRelationship } from '@/generated/prisma/client'

export type CreateGuardianData = {
  firstName: string
  lastName: string
  phone?: string | null
  occupation?: string | null
  studentId: string
  relationship: GuardianRelationship
  isPrimary?: boolean
  isFinancialResponsible?: boolean
  canPickUp?: boolean
  hasLegalCustody?: boolean
  livesWith?: boolean
  emergencyOrder?: number | null
}

export type UpdateGuardianData = {
  firstName?: string
  lastName?: string
  phone?: string | null
  occupation?: string | null
}
