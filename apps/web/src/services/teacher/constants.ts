import type { EmploymentType } from '@/generated/prisma/client'

export const EMPLOYMENT_TYPES = ['PERMANENT', 'CONTRACT', 'VACATAIRE'] as const satisfies readonly EmploymentType[]

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  PERMANENT: 'Titulaire',
  CONTRACT: 'Contractuel',
  VACATAIRE: 'Vacataire',
}
