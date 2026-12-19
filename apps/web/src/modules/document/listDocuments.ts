import 'server-only'
import type { AttachableResourceType } from '@/lib/storage/storageKeys'
import type { DocumentTypeValue } from '@/services/document/constants'
import { canReadDocument } from '@/services/document/policy'
import { getDocuments } from '@/services/document/server'
import { loadDocumentActor, type DocumentFailure, type DocumentRequester } from './documentActor'
import { resolveDocumentResource } from './resolveDocumentResource'

/** Pièces d'une ressource de l'école, limitées à celles que l'acteur a le droit de lire (la liste cachée n'est pas filtrée par droit). */
export async function listDocuments(requester: DocumentRequester, resourceType: AttachableResourceType, resourceId: string) {
  const actor = await loadDocumentActor(requester)
  if (!canReadDocument(actor, { resourceType, type: 'GENERAL' })) return { error: 'Accès refusé', status: 403 } satisfies DocumentFailure
  if (!(await resolveDocumentResource(resourceType, resourceId, requester.schoolId))) return { error: 'Élément introuvable', status: 404 } satisfies DocumentFailure

  const documents = await getDocuments(requester.schoolId, resourceType, resourceId)
  return { data: documents.filter((document) => canReadDocument(actor, { resourceType, type: document.type as DocumentTypeValue })) }
}
