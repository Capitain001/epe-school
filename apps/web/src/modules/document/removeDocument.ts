import 'server-only'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { logAuditAsync } from '@/services/audit-log/server'
import { canRemoveDocument, isDocumentRemovalLocked } from '@/services/document/policy'
import { findDocument, softDeleteDocumentInTx } from '@/services/document/server'
import { releaseStorageInTx } from '@/services/school-usage/server'
import { loadDocumentActor, type DocumentFailure, type DocumentRequester } from './documentActor'
import { resolveDocumentResource } from './resolveDocumentResource'

/**
 * Suppression logique : la ligne reste (historique), le compteur est libéré tout de suite (le quota est un contrat
 * visible de l'utilisateur), le fichier est purgé plus tard par la maintenance. Refusée pour ce qui prouve un
 * encaissement (D9) : une correction passe par un nouveau document.
 */
export async function removeDocument(requester: DocumentRequester, documentId: string): Promise<{ data: { id: string } } | DocumentFailure> {
  const document = await findDocument(documentId, requester.schoolId)
  if (!document) return { error: 'Document introuvable', status: 404 }

  const actor = await loadDocumentActor(requester)
  const resource = await resolveDocumentResource(document.resourceType, document.resourceId, requester.schoolId)
  const subject = { resourceType: document.resourceType, type: document.type, resourceStatus: resource?.status ?? null }
  if (isDocumentRemovalLocked(subject)) return { error: 'Ce justificatif ne peut pas être supprimé : ajoutez un nouveau document pour le corriger', status: 403 }
  if (!canRemoveDocument(actor, subject)) return { error: 'Accès refusé', status: 403 }

  const removed = await prisma.$transaction(async (tx) => {
    if (!(await softDeleteDocumentInTx(tx, document.id, requester.schoolId))) return false
    await releaseStorageInTx(tx, requester.schoolId, document.sizeBytes)
    return true
  })
  if (!removed) return { error: 'Document introuvable', status: 404 }

  await invalidateEvent('DOCUMENT_REMOVED', requester.schoolId, document.resourceId)
  logAuditAsync({ userId: requester.userId, schoolId: requester.schoolId, action: 'DELETE', resource: 'DOCUMENT', resourceId: document.id, details: { resourceType: document.resourceType, type: document.type } })
  return { data: { id: document.id } }
}
