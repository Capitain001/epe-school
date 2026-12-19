// Constantes des pièces jointes partagées par le serveur (apps/web) et les clients : elles ne doivent jamais diverger.
// Le serveur garde sa propre copie (services/document/constants.ts, testable sous Node) ; un test vérifie l'égalité.

export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024

export const DOCUMENT_TYPES = ['GENERAL', 'PROFILE', 'PEDAGOGY', 'FINANCE', 'MEDICAL', 'DISCIPLINE'] as const
export type DocumentType = (typeof DOCUMENT_TYPES)[number]

export const ATTACHABLE_RESOURCE_TYPES = [
  'STUDENT',
  'APPLICANT',
  'PAYMENT',
  'EXPENSE',
  'CLASS_COUNCIL',
  'ANNOUNCEMENT',
  'DISCIPLINE_INCIDENT',
  'ATTENDANCE_JUSTIFICATION',
  'TEACHER',
  'CLASSROOM',
  'USER',
] as const
export type AttachableResourceType = (typeof ATTACHABLE_RESOURCE_TYPES)[number]

/** Extensions acceptées (le serveur vérifie les octets, jamais le nom ni le type annoncé). */
export const DOCUMENT_ACCEPTED_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png', 'docx'] as const
