import { CACHE } from '@/cache/server/key'

// Les écritures invalident les listes par ressource ; la clé de détail (`resourceId`) cible une seule liste.
export const DOCUMENT_GRAPH = {
  DOCUMENT_CREATED: (schoolId: string, resourceId?: string) => [CACHE.DOCUMENT(schoolId), ...(resourceId ? [CACHE.DOCUMENT(schoolId, resourceId)] : [])],
  DOCUMENT_UPDATED: (schoolId: string, resourceId?: string) => [CACHE.DOCUMENT(schoolId), ...(resourceId ? [CACHE.DOCUMENT(schoolId, resourceId)] : [])],
  DOCUMENT_REMOVED: (schoolId: string, resourceId?: string) => [CACHE.DOCUMENT(schoolId), ...(resourceId ? [CACHE.DOCUMENT(schoolId, resourceId)] : [])],
}
