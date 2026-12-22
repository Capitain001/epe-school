// Règles pures de présentation de la fiche élève en sections (Phase 3 / Lot 7).

export type StudentDocumentKey =
  | 'birthCertificate'
  | 'exitCertificate'
  | 'vaccination'
  | 'insurance'
  | 'photo'

export type StudentDocumentChecklistState = Record<StudentDocumentKey, boolean>

export const STUDENT_REQUIRED_DOCUMENTS: { key: StudentDocumentKey; label: string }[] = [
  { key: 'birthCertificate', label: 'Acte de naissance' },
  { key: 'exitCertificate', label: 'Certificat de sortie / transfert' },
  { key: 'vaccination', label: 'Carnet de vaccination' },
  { key: 'insurance', label: 'Assurance scolaire' },
  { key: 'photo', label: 'Photo d’identité' },
]

export const BLOOD_GROUP_OPTIONS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const
export type BloodGroupOption = (typeof BLOOD_GROUP_OPTIONS)[number]

export const MOVEMENT_TYPE_LABEL: Record<string, string> = {
  NEW_ENROLLMENT: 'Nouvelle inscription',
  TRANSFER_IN: 'Transfert entrant',
  READMISSION: 'Réadmission',
  RE_ENROLLMENT: 'Réinscription',
  PROMOTION: 'Passage',
  REPEAT: 'Redoublement',
}

export const ENROLLMENT_STATUS_LABEL: Record<string, string> = {
  ACTIVE: 'En cours',
  COMPLETED: 'Terminée',
  TRANSFERRED: 'Transférée',
  WITHDRAWN: 'Retirée',
}

export function countProvidedDocuments(
  checklist: Partial<StudentDocumentChecklistState> | null | undefined,
): { provided: number; total: number } {
  const total = STUDENT_REQUIRED_DOCUMENTS.length
  if (!checklist) return { provided: 0, total }
  let provided = 0
  for (const item of STUDENT_REQUIRED_DOCUMENTS) {
    if (checklist[item.key] === true) provided++
  }
  return { provided, total }
}

export function hasEmergencyContact(
  guardians: readonly { emergencyOrder?: number | null }[],
): boolean {
  return guardians.some((g) => typeof g.emergencyOrder === 'number' && g.emergencyOrder >= 1)
}

export function sortGuardiansForDisplay<
  T extends {
    isPrimary: boolean
    emergencyOrder?: number | null
    guardian: { user: { lastName?: string | null; firstName?: string | null } }
  },
>(guardians: readonly T[]): T[] {
  return [...guardians].sort((a, b) => {
    if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1
    const aOrder = a.emergencyOrder ?? Number.MAX_SAFE_INTEGER
    const bOrder = b.emergencyOrder ?? Number.MAX_SAFE_INTEGER
    if (aOrder !== bOrder) return aOrder - bOrder
    const aName = `${a.guardian.user.lastName ?? ''} ${a.guardian.user.firstName ?? ''}`.trim()
    const bName = `${b.guardian.user.lastName ?? ''} ${b.guardian.user.firstName ?? ''}`.trim()
    return aName.localeCompare(bName, 'fr')
  })
}

export function splitCurrentAndPastEnrollments<
  T extends { status: string; leftAt: string | Date | null },
>(enrollments: readonly T[]): { current: T | null; history: T[] } {
  let current: T | null = null
  const history: T[] = []
  for (const item of enrollments) {
    if (!current && item.status === 'ACTIVE' && item.leftAt === null) {
      current = item
    } else {
      history.push(item)
    }
  }
  return { current, history }
}
