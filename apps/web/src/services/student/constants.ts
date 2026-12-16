import type { Sex, StudentStatus } from '@/generated/prisma/browser'

export const SEX_LABEL: Record<Sex, string> = {
  MALE: 'Masculin',
  FEMALE: 'Féminin',
}

/** Sexe inconnu : la donnée reste vide, jamais devinée. */
export function formatStudentSexLabel(sex: Sex | null) {
  return sex ? SEX_LABEL[sex] : '—'
}

export const STUDENT_STATUS_LABEL: Record<StudentStatus, string> = {
  ACTIVE: 'Actif',
  TRANSFERRED: 'Transféré',
  ALUMNI: 'Ancien élève',
  INACTIVE: 'Inactif',
}
