// Codes d'erreur stables des opérations sur les élèves (import, inscription, dossier).
// Partagé par le serveur (qui les renseigne dans `RpcResult`) et le bureau (qui les transforme en phrase).
// Aucun import : le fichier est lisible tel quel par les tests serveur (Node) et par le bureau (Bun).

/** Codes propres au domaine élève : un code = une phrase du catalogue du bureau. */
export const STUDENT_OPERATION_ERROR_CODES = [
  // Inscription (une valeur par refus de `EnrollmentRefusal`)
  'ENROLLMENT_STUDENT_INACTIVE',
  'ENROLLMENT_ALREADY_ENROLLED_IN_YEAR',
  'ENROLLMENT_SAME_CLASSROOM',
  'ENROLLMENT_YEAR_MISMATCH',
  'ENROLLMENT_CLASSROOM_FULL',
  'BULK_ENROLLMENT_EMPTY',
  'BULK_ENROLLMENT_TOO_MANY',
  'BULK_ENROLLMENT_REFUSED',
  // Introuvable
  'STUDENT_NOT_FOUND',
  'CLASSROOM_NOT_FOUND',
  'ENROLLMENT_NOT_FOUND',
  'GUARDIAN_LINK_NOT_FOUND',
  'APPLICANT_NOT_FOUND',
  'ACADEMIC_YEAR_NOT_FOUND',
  // Admission d'un candidat et passage d'année
  'ADMISSION_CLASSROOM_YEAR_MISMATCH',
  'PROMOTION_SAME_YEAR',
  'PROMOTION_TARGET_YEAR_MISMATCH',
  'PROMOTION_REPEAT_LEVEL_MISMATCH',
  'PROMOTION_MISSING_TARGETS',
  // Import
  'IMPORT_BATCH_NOT_FOUND',
  'IMPORT_BATCH_ALREADY_PROCESSED',
  'IMPORT_BATCH_NOT_PREVIEW',
  'IMPORT_NO_VALID_ROWS',
  'IMPORT_ERROR_ROWS_BLOCK',
  'IMPORT_TOO_MANY_ROWS',
  'IMPORT_STALE_PREVIEW',
  'IMPORT_UNRESOLVED_DECISIONS',
  // Saisie refusée par la validation (le détail voyage dans `params.detail`)
  'VALIDATION_FAILED',
] as const

export type StudentOperationErrorCode = (typeof STUDENT_OPERATION_ERROR_CODES)[number]

/** Codes génériques déjà émis par `buildError` : l'action n'est pas migrée, le texte serveur reste affiché. */
export const GENERIC_ERROR_CODES = [
  'UNAUTHORIZED',
  'FORBIDDEN',
  'NOT_FOUND',
  'BAD_REQUEST',
  'CONFLICT',
  'UNAVAILABLE',
] as const

/** Erreur imprévue côté serveur : le bureau affiche la phrase « rien n'a été modifié » avec un code de référence. */
export const UNEXPECTED_ERROR_CODE = 'SERVER'

/** Paramètres d'une erreur (noms, nombres, dates ISO) : jamais de données techniques. */
export type RpcErrorParams = Record<string, string | number | boolean | null>

export function isStudentOperationErrorCode(code: unknown): code is StudentOperationErrorCode {
  return typeof code === 'string' && (STUDENT_OPERATION_ERROR_CODES as readonly string[]).includes(code)
}

export function isGenericErrorCode(code: unknown): boolean {
  return typeof code === 'string' && (GENERIC_ERROR_CODES as readonly string[]).includes(code)
}
