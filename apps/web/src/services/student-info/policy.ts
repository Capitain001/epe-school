// Règles pures du dossier complémentaire élève (santé, pièces à fournir, notes confidentielles).
// Testable sans base de données.

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const
export type BloodGroup = (typeof BLOOD_GROUPS)[number]

export type StudentMedicalInfo = {
  bloodGroup: BloodGroup | null
  allergies: string | null
  chronicConditions: string | null
  emergencyNote: string | null
}

export type StudentDocumentChecklist = {
  birthCertificate: boolean
  exitCertificate: boolean
  vaccination: boolean
  insurance: boolean
  photo: boolean
}

export const EMPTY_MEDICAL_INFO: StudentMedicalInfo = {
  bloodGroup: null,
  allergies: null,
  chronicConditions: null,
  emergencyNote: null,
}

export const EMPTY_DOCUMENT_CHECKLIST: StudentDocumentChecklist = {
  birthCertificate: false,
  exitCertificate: false,
  vaccination: false,
  insurance: false,
  photo: false,
}

export type StudentProfilePermissions = {
  canReadMedical: boolean
  canEditMedical: boolean
  canReadConfidentialNotes: boolean
  canEditConfidentialNotes: boolean
}

export type RawStudentProfileInfo = {
  nationalId: string | null
  previousSchoolName: string | null
  previousLevel: string | null
  previousAverage: number | null
  medicalInfo: unknown
  confidentialNotes: string | null
  documentChecklist: unknown
}

export type ProjectedStudentProfile = {
  nationalId: string | null
  previousSchoolName: string | null
  previousLevel: string | null
  previousAverage: number | null
  documentChecklist: StudentDocumentChecklist
  medicalInfo: StudentMedicalInfo | null
  confidentialNotes: string | null
  permissions: StudentProfilePermissions
}

/**
 * Calcule les droits santé (`DOCUMENT_MEDICAL`) et notes confidentielles (`DISCIPLINE`).
 * `ADMIN` et `DIRECTOR` ont accès d'office (aligné sur `resolveSchoolAccess`).
 */
export function resolveStudentProfilePermissions(
  userRoles: readonly string[],
  grantedPermissions: readonly { resource: string; action: string }[],
): StudentProfilePermissions {
  if (userRoles.some((role) => role === 'ADMIN' || role === 'DIRECTOR')) {
    return {
      canReadMedical: true,
      canEditMedical: true,
      canReadConfidentialNotes: true,
      canEditConfidentialNotes: true,
    }
  }

  const has = (resource: string, action: string) =>
    grantedPermissions.some((p) => p.resource === resource && p.action === action)

  return {
    canReadMedical: has('DOCUMENT_MEDICAL', 'READ') || has('DOCUMENT_MEDICAL', 'UPDATE'),
    canEditMedical: has('DOCUMENT_MEDICAL', 'UPDATE') || has('DOCUMENT_MEDICAL', 'CREATE'),
    canReadConfidentialNotes: has('DISCIPLINE', 'READ') || has('DISCIPLINE', 'UPDATE'),
    canEditConfidentialNotes: has('DISCIPLINE', 'UPDATE') || has('DISCIPLINE', 'CREATE'),
  }
}

function cleanString(value: unknown, maxLen: number): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  return trimmed.slice(0, maxLen)
}

export function normalizeMedicalInfo(raw: unknown): StudentMedicalInfo {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_MEDICAL_INFO }
  const obj = raw as Record<string, unknown>
  const bg = typeof obj.bloodGroup === 'string' && (BLOOD_GROUPS as readonly string[]).includes(obj.bloodGroup)
    ? (obj.bloodGroup as BloodGroup)
    : null
  return {
    bloodGroup: bg,
    allergies: cleanString(obj.allergies, 300),
    chronicConditions: cleanString(obj.chronicConditions, 500),
    emergencyNote: cleanString(obj.emergencyNote, 500),
  }
}

export function normalizeDocumentChecklist(raw: unknown): StudentDocumentChecklist {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_DOCUMENT_CHECKLIST }
  const obj = raw as Record<string, unknown>
  return {
    birthCertificate: obj.birthCertificate === true,
    exitCertificate: obj.exitCertificate === true,
    vaccination: obj.vaccination === true,
    insurance: obj.insurance === true,
    photo: obj.photo === true,
  }
}

/** Ne renvoie jamais `medicalInfo` ni `confidentialNotes` à un utilisateur sans droit correspondant. */
export function projectStudentProfileForViewer(
  raw: RawStudentProfileInfo | null,
  permissions: StudentProfilePermissions,
): ProjectedStudentProfile {
  return {
    nationalId: raw?.nationalId ?? null,
    previousSchoolName: raw?.previousSchoolName ?? null,
    previousLevel: raw?.previousLevel ?? null,
    previousAverage: raw?.previousAverage ?? null,
    documentChecklist: normalizeDocumentChecklist(raw?.documentChecklist),
    medicalInfo: permissions.canReadMedical ? normalizeMedicalInfo(raw?.medicalInfo) : null,
    confidentialNotes: permissions.canReadConfidentialNotes ? (raw?.confidentialNotes ?? null) : null,
    permissions,
  }
}

/** Contrôle qu'une mise à jour ne touche pas à un champ protégé sans le droit requis. */
export function assertCanEditProfileFields(
  patch: { medicalInfo?: unknown; confidentialNotes?: unknown },
  permissions: StudentProfilePermissions,
): { ok: true } | { ok: false; message: string } {
  if (patch.medicalInfo !== undefined && !permissions.canEditMedical) {
    return { ok: false, message: 'Accès refusé : droit médical (DOCUMENT_MEDICAL) requis pour modifier la santé.' }
  }
  if (patch.confidentialNotes !== undefined && !permissions.canEditConfidentialNotes) {
    return { ok: false, message: 'Accès refusé : droit DISCIPLINE requis pour modifier les notes confidentielles.' }
  }
  return { ok: true }
}

/** Valide un ordre de contact d'urgence (`null` ou entier >= 1). */
export function validateEmergencyOrder(value: number | null | undefined): { ok: true } | { ok: false; message: string } {
  if (value === null || value === undefined) return { ok: true }
  if (!Number.isInteger(value) || value < 1 || value > 20) {
    return { ok: false, message: 'L’ordre d’urgence doit être un entier entre 1 et 20.' }
  }
  return { ok: true }
}
