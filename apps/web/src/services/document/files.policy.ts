// Règles pures des pièces jointes : type par signature, nom affiché, quota, en-têtes de téléchargement.
import { inspectDocxArchive } from '../../lib/files/inspectDocxArchive.ts'
import type { DocumentExtension } from '../../lib/storage/storageKeys.ts'
import { DOCUMENT_MAX_BYTES, DOCUMENT_NAME_MAX_LENGTH, type DocumentMime } from './constants.ts'

const startsWith = (bytes: Uint8Array, signature: number[]) => signature.every((byte, i) => bytes[i] === byte)

export type DetectedDocument = { mimeType: DocumentMime; extension: DocumentExtension }

const MIME_BY_EXTENSION: Record<DocumentExtension, DocumentMime> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  png: 'image/png',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}

export function mimeTypeForExtension(extension: DocumentExtension): DocumentMime {
  return MIME_BY_EXTENSION[extension]
}

/** Type réel d'après les premiers octets (le type annoncé par le client n'est jamais cru) ; null si non pris en charge. */
export function detectDocumentType(bytes: Uint8Array): DetectedDocument | null {
  if (bytes.length >= 5 && startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return { mimeType: MIME_BY_EXTENSION.pdf, extension: 'pdf' } // « %PDF- »
  if (bytes.length >= 3 && startsWith(bytes, [0xff, 0xd8, 0xff])) return { mimeType: MIME_BY_EXTENSION.jpg, extension: 'jpg' }
  if (bytes.length >= 8 && startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mimeType: MIME_BY_EXTENSION.png, extension: 'png' }
  if (bytes.length >= 4 && startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) return { mimeType: MIME_BY_EXTENSION.docx, extension: 'docx' } // ZIP : à confirmer par inspectDocxArchive
  return null
}

/** Message d'erreur, ou null si le contenu est acceptable. */
export function validateDocumentBytes(bytes: Uint8Array): { error: string } | { detected: DetectedDocument } {
  if (bytes.length === 0) return { error: 'Fichier vide' }
  if (bytes.length > DOCUMENT_MAX_BYTES) return { error: `Fichier trop lourd (maximum ${Math.round(DOCUMENT_MAX_BYTES / 1024 / 1024)} Mo)` }
  const detected = detectDocumentType(bytes)
  if (!detected) return { error: 'Format non pris en charge (PDF, JPEG, PNG ou Word)' }
  if (detected.extension === 'docx') {
    const inspection = inspectDocxArchive(bytes)
    if (!inspection.ok) return { error: inspection.reason }
  }
  return { detected }
}

/** Nom affiché : NFC, sans caractères de contrôle ni séparateurs de chemin, 200 caractères. Jamais un nom de fichier sur disque. */
export function sanitizeDocumentName(raw: string) {
  const cleaned = raw
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[\\/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return Array.from(cleaned).slice(0, DOCUMENT_NAME_MAX_LENGTH).join('').trim()
}

export type StorageQuotaCheck = { ok: true } | { ok: false; error: string }

/** `limit` absent ou null = illimité. */
export function checkStorageQuota({ used, incoming, limit }: { used: number; incoming: number; limit: number | null | undefined }): StorageQuotaCheck {
  if (limit === null || limit === undefined) return { ok: true }
  return used + incoming <= limit ? { ok: true } : { ok: false, error: 'Espace de stockage de l’école insuffisant' }
}

/** Lit `maxStorageBytes` dans `Plan.features` ; toute valeur non numérique positive = illimité. */
export function readStorageLimit(features: unknown): number | null {
  if (!features || typeof features !== 'object') return null
  const value = (features as Record<string, unknown>).maxStorageBytes
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
}

/** En-tête Content-Disposition : le nom affiché n'est jamais un nom de fichier du disque (RFC 6266 / 5987). */
export function buildDocumentContentDisposition(name: string, extension: DocumentExtension) {
  const base = sanitizeDocumentName(name) || 'document'
  const withExtension = base.toLowerCase().endsWith(`.${extension}`) ? base : `${base}.${extension}`
  const ascii = withExtension.replace(/[^\x20-\x7e]/g, '_').replace(/["\\%;]/g, '_')
  const encoded = encodeURIComponent(withExtension).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`
}

export const DOWNLOAD_SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': 'sandbox',
  'Cache-Control': 'private, no-store',
} as const
