import 'server-only'
import { createHash } from 'node:crypto'
import { readStoredFile } from '@/lib/storage/storedFiles'
import { parseStoredFileKey } from '@/lib/storage/storageKeys'
import { logAuditAsync } from '@/services/audit-log/server'
import { AUDITED_DOWNLOAD_TYPES, type DocumentTypeValue } from '@/services/document/constants'
import { canReadDocument } from '@/services/document/policy'
import { findDocument } from '@/services/document/server'
import { loadDocumentActor, type DocumentFailure, type DocumentRequester } from './documentActor'

export type DocumentDownload = { data: { bytes: Uint8Array; name: string; mimeType: string; extension: string } }

/**
 * Téléchargement par `documentId` (jamais par chemin : le client ne voit jamais `Document.path`).
 * Autre école, supprimé ou inconnu → 404 (on ne révèle pas l'existence). Le contenu lu est vérifié contre l'empreinte.
 * Audit seulement pour MEDICAL et DISCIPLINE.
 */
export async function readDocumentFile(requester: DocumentRequester, documentId: string): Promise<DocumentDownload | DocumentFailure> {
  const document = await findDocument(documentId, requester.schoolId)
  if (!document) return { error: 'Document introuvable', status: 404 }

  const actor = await loadDocumentActor(requester)
  if (!canReadDocument(actor, { resourceType: document.resourceType, type: document.type })) return { error: 'Accès refusé', status: 403 }

  const key = parseStoredFileKey(document.path)
  if (!key || key.family !== 'resources' || key.schoolId !== requester.schoolId) return { error: 'Document introuvable', status: 404 }

  const bytes = await readStoredFile(document.path)
  if (!bytes) return { error: 'Fichier introuvable sur ce poste', status: 404 }
  if (createHash('sha256').update(bytes).digest('hex') !== document.contentSha256) return { error: 'Fichier corrompu', status: 500 }

  if (AUDITED_DOWNLOAD_TYPES.includes(document.type as DocumentTypeValue)) {
    logAuditAsync({ userId: requester.userId, schoolId: requester.schoolId, action: 'EXPORT', resource: 'DOCUMENT', resourceId: document.id, details: { type: document.type } })
  }
  return { data: { bytes, name: document.name, mimeType: document.mimeType, extension: key.extension } }
}
