// Droits des pièces jointes : fonctions pures (testables sans base). Double contrôle (D7) :
// le droit DOCUMENT ET la lecture de la ressource rattachée, plus un droit dédié pour les pièces MEDICAL (Q2).
import type { AttachableResourceType } from '../../lib/storage/storageKeys.ts'
import type { DocumentTypeValue } from './constants.ts'

type Grant = { resource: string; action: string }
export type DocumentActor = { roles: readonly string[]; permissions: readonly Grant[] }
export type DocumentAction = 'READ' | 'CREATE' | 'DELETE'

/** Droit de lecture exigé sur la ressource rattachée. */
export const permissionResourceForAttachedResource: Record<AttachableResourceType, string> = {
  STUDENT: 'STUDENT',
  APPLICANT: 'APPLICANT',
  PAYMENT: 'PAYMENT',
  EXPENSE: 'EXPENSE',
  CLASS_COUNCIL: 'CLASS_COUNCIL',
  ANNOUNCEMENT: 'ANNOUNCEMENT',
  DISCIPLINE_INCIDENT: 'DISCIPLINE',
  ATTENDANCE_JUSTIFICATION: 'ATTENDANCE',
  TEACHER: 'TEACHER',
  CLASSROOM: 'CLASSROOM',
  USER: 'USER',
}

const hasGrant = (actor: DocumentActor, resource: string, action: string) => actor.permissions.some((p) => p.resource === resource && p.action === action)
const isFullAccess = (actor: DocumentActor) => actor.roles.some((role) => role === 'ADMIN' || role === 'DIRECTOR')
// Parents et élèves : aucun accès aux pièces en v1 (Q5) ; l'accès passe par les fonctions.
const isFamilyOnly = (actor: DocumentActor) => actor.roles.length > 0 && actor.roles.every((role) => role === 'PARENT' || role === 'STUDENT')

function can(actor: DocumentActor, action: DocumentAction, resourceType: string, type: DocumentTypeValue) {
  if (actor.roles.length === 0 || isFamilyOnly(actor)) return false
  if (!(resourceType in permissionResourceForAttachedResource)) return false // COURSE, EVENT et inconnus : refusés
  if (isFullAccess(actor)) return true
  const attached = permissionResourceForAttachedResource[resourceType as AttachableResourceType]
  if (!hasGrant(actor, 'DOCUMENT', action) || !hasGrant(actor, attached, 'READ')) return false
  return type !== 'MEDICAL' || hasGrant(actor, 'DOCUMENT_MEDICAL', action)
}

export const canReadDocument = (actor: DocumentActor, doc: { resourceType: string; type: DocumentTypeValue }) => can(actor, 'READ', doc.resourceType, doc.type)
export const canCreateDocument = (actor: DocumentActor, doc: { resourceType: string; type: DocumentTypeValue }) => can(actor, 'CREATE', doc.resourceType, doc.type)

/** Intégrité historique (D9) : on ne supprime pas ce qui prouve un encaissement ; une correction passe par un nouveau document. */
export function isDocumentRemovalLocked(doc: { resourceType: string; resourceStatus?: string | null }) {
  if (doc.resourceType === 'PAYMENT') return true
  return doc.resourceType === 'EXPENSE' && (doc.resourceStatus === 'APPROVED' || doc.resourceStatus === 'PAID')
}

export function canRemoveDocument(actor: DocumentActor, doc: { resourceType: string; type: DocumentTypeValue; resourceStatus?: string | null }) {
  return can(actor, 'DELETE', doc.resourceType, doc.type) && !isDocumentRemovalLocked(doc)
}
