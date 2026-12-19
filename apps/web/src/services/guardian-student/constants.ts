import type { GuardianRelationship } from '@/generated/prisma/client'

export const GUARDIAN_RELATIONSHIPS = [
  'FATHER',
  'MOTHER',
  'TUTOR',
  'OTHER',
] as const satisfies readonly GuardianRelationship[]

export const GUARDIAN_RELATIONSHIP_LABELS: Record<GuardianRelationship, string> = {
  FATHER: 'Père',
  MOTHER: 'Mère',
  TUTOR: 'Tuteur',
  OTHER: 'Autre',
}
