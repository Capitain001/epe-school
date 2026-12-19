import 'server-only'
import { createHash, randomUUID } from 'node:crypto'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { removeStoredFile, writeStoredFile } from '@/lib/storage/storedFiles'
import { buildDocumentKey, type AttachableResourceType } from '@/lib/storage/storageKeys'
import { logAuditAsync } from '@/services/audit-log/server'
import { type DocumentTypeValue } from '@/services/document/constants'
import { checkStorageQuota, sanitizeDocumentName, validateDocumentBytes } from '@/services/document/files.policy'
import { canCreateDocument } from '@/services/document/policy'
import { createDocumentInTx } from '@/services/document/server'
import { getStorageUsage, reserveStorageInTx } from '@/services/school-usage/server'
import { loadDocumentActor, type DocumentFailure, type DocumentRequester } from './documentActor'
import { resolveDocumentResource } from './resolveDocumentResource'

export type StoreDocumentInput = {
  resourceType: AttachableResourceType
  resourceId: string
  type: DocumentTypeValue
  name: string
  bytes: Uint8Array
}

export type StoredDocument = { id: string; resourceType: string; resourceId: string; name: string; type: string; mimeType: string; sizeBytes: number; createdAt: Date }
export type StoreDocumentResult = { data: StoredDocument } | DocumentFailure

class QuotaExceeded extends Error {}

/**
 * Enregistre une pièce jointe (envoi manuel ET fichiers générés conservés au dossier par T4 : mêmes contrôles).
 * Ordre (D5) : tout valider AVANT la transaction (PGlite n'a qu'une connexion), écrire le fichier de façon atomique,
 * puis ligne `Document` + compteur dans UNE transaction ; si elle échoue, le fichier est supprimé.
 * Un plantage entre les deux laisse un fichier orphelin, récupéré par la purge (le contraire serait pire).
 */
export async function storeDocumentFile(requester: DocumentRequester, input: StoreDocumentInput): Promise<StoreDocumentResult> {
  const actor = await loadDocumentActor(requester)
  if (!canCreateDocument(actor, input)) return { error: 'Accès refusé', status: 403 }

  const name = sanitizeDocumentName(input.name)
  if (!name) return { error: 'Nom de fichier invalide', status: 400 }
  const checked = validateDocumentBytes(input.bytes)
  if ('error' in checked) return { error: checked.error, status: 400 }

  const resource = await resolveDocumentResource(input.resourceType, input.resourceId, requester.schoolId)
  if (!resource) return { error: 'Élément introuvable', status: 404 }

  const usage = await getStorageUsage(requester.schoolId)
  const quota = checkStorageQuota({ used: usage.used, incoming: input.bytes.length, limit: usage.limit })
  if (!quota.ok) return { error: quota.error, status: 413 }

  const documentId = randomUUID()
  const path = buildDocumentKey({ schoolId: requester.schoolId, resourceType: input.resourceType, resourceId: input.resourceId, documentId, extension: checked.detected.extension })
  const contentSha256 = createHash('sha256').update(input.bytes).digest('hex')

  await writeStoredFile(path, input.bytes)
  try {
    const created = await prisma.$transaction(async (tx) => {
      const document = await createDocumentInTx(tx, {
        id: documentId,
        schoolId: requester.schoolId,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        uploadedById: requester.userId,
        name,
        path,
        type: input.type,
        mimeType: checked.detected.mimeType,
        sizeBytes: input.bytes.length,
        contentSha256,
      })
      // Incrément conditionnel : fait foi si deux envois se croisent à la limite.
      if (!(await reserveStorageInTx(tx, requester.schoolId, input.bytes.length, usage.limit))) throw new QuotaExceeded()
      return document
    })

    await invalidateEvent('DOCUMENT_CREATED', requester.schoolId, input.resourceId)
    logAuditAsync({
      userId: requester.userId,
      schoolId: requester.schoolId,
      action: 'CREATE',
      resource: 'DOCUMENT',
      resourceId: created.id,
      details: { resourceType: input.resourceType, resourceId: input.resourceId, type: input.type, sizeBytes: input.bytes.length },
    })
    return { data: created }
  } catch (error) {
    await removeStoredFile(path) // la base n'a pas bougé : aucun fichier laissé
    if (error instanceof QuotaExceeded) return { error: 'Espace de stockage de l’école insuffisant', status: 413 }
    throw error
  }
}
