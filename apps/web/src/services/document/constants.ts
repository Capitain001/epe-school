export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024
export const DOCUMENT_NAME_MAX_LENGTH = 200

export const DOCUMENT_TYPES = ['GENERAL', 'PROFILE', 'PEDAGOGY', 'FINANCE', 'MEDICAL', 'DISCIPLINE'] as const
export type DocumentTypeValue = (typeof DOCUMENT_TYPES)[number]

export const DOCUMENT_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'] as const
export type DocumentMime = (typeof DOCUMENT_MIME_TYPES)[number]

/** Types dont le téléchargement est tracé dans l'audit (le volume des autres n'apporterait que du bruit). */
export const AUDITED_DOWNLOAD_TYPES: readonly DocumentTypeValue[] = ['MEDICAL', 'DISCIPLINE']

/** Délais de purge (D12). */
export const DELETED_FILE_RETENTION_DAYS = 30
export const ORPHAN_GRACE_MS = 60 * 60 * 1000
