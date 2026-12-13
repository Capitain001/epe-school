import type { Sex, StudentStatus } from '@/generated/prisma/browser'

export const SEX_LABEL: Record<Sex, string> = {
  MALE: 'Masculin',
  FEMALE: 'Féminin',
}

export const STUDENT_STATUS_LABEL: Record<StudentStatus, string> = {
  ACTIVE: 'Actif',
  TRANSFERRED: 'Transféré',
  ALUMNI: 'Ancien élève',
  INACTIVE: 'Inactif',
}
