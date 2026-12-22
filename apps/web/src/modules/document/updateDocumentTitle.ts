import 'server-only'
import { invalidateEvent } from '@/cache/server/graph'
import { logAuditAsync } from '@/services/audit-log/server'
import { canCreateDocument } from '@/services/document/policy'
import { findDocument, setDocumentTitle } from '@/services/document/server'
import { loadDocumentActor, type DocumentFailure, type DocumentRequester } from './documentActor'

/** Classement d'une pièce : même droit que l'ajout (qui peut joindre un fichier peut le titrer). */
export async function updateDocumentTitle(
  requester: DocumentRequester,
  documentId: string,
  title: string | null,
): Promise<{ data: { id: string; title: string | null } } | DocumentFailure> {
  const document = await findDocument(documentId, requester.schoolId)
  if (!document) return { error: 'Document introuvable', status: 404 }

  const actor = await loadDocumentActor(requester)
  if (!canCreateDocument(actor, document)) return { error: 'Accès refusé', status: 403 }

  if (!(await setDocumentTitle(document.id, requester.schoolId, title))) return { error: 'Document introuvable', status: 404 }

  await invalidateEvent('DOCUMENT_UPDATED', requester.schoolId, document.resourceId)
  logAuditAsync({ userId: requester.userId, schoolId: requester.schoolId, action: 'UPDATE', resource: 'DOCUMENT', resourceId: document.id, details: { title } })
  return { data: { id: document.id, title } }
}
