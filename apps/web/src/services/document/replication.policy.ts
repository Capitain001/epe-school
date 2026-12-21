// Règles pures de la copie cloud des pièces jointes (T2b) — testables sans disque, base ni réseau.
// Les octets sont adressés par `contentSha256` : un PUT rejoué ne change rien (idempotent).
import { createHash } from 'node:crypto'
import { computeReplicationBackoffMs } from '../../modules/sync/replicationPolicy.ts'

const SHA256 = /^[0-9a-f]{64}$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/** Clé cloud d'un contenu : un préfixe par école, jamais le chemin du hub ni le nom d'origine. null si l'entrée est invalide. */
export function buildCloudObjectKey(schoolId: string, contentSha256: string) {
  return UUID.test(schoolId) && SHA256.test(contentSha256) ? `schools/${schoolId}/documents/${contentSha256}` : null
}

export type ReplicableDocument = { id: string; contentSha256: string; deletedAt: Date | null }
export type FileReplicationState = { documentId: string; contentSha256: string; replicatedAt: Date | null; failures: number; lastAttemptAt: Date | null }

/**
 * Documents à envoyer : non supprimés, jamais copiés (ou copiés avec une autre empreinte),
 * et dont le délai de reprise (backoff D18) est écoulé. Ordre : jamais tentés, puis essai le plus ancien (tri stable avant la limite).
 */
export function planFileUploads<T extends ReplicableDocument>(input: { documents: readonly T[]; states: readonly FileReplicationState[]; now: Date; limit: number }) {
  const byDocument = new Map(input.states.map((state) => [state.documentId, state]))
  const due: T[] = []
  for (const document of input.documents) {
    if (document.deletedAt) continue
    const state = byDocument.get(document.id)
    if (state?.replicatedAt && state.contentSha256 === document.contentSha256) continue
    if (state && state.failures > 0 && state.lastAttemptAt) {
      const retryAt = state.lastAttemptAt.getTime() + computeReplicationBackoffMs(state.failures)
      if (input.now.getTime() < retryAt) continue
    }
    due.push(document)
  }
  // Jamais tentés d'abord, puis le plus ancien essai : un document qui échoue sans cesse ne bloque pas les autres.
  const lastAttempt = (document: T) => byDocument.get(document.id)?.lastAttemptAt?.getTime() ?? 0
  due.sort((a, b) => lastAttempt(a) - lastAttempt(b))
  return due.slice(0, input.limit)
}

/** Octets restaurés acceptés seulement s'ils correspondent à l'empreinte de la ligne (fichier local perdu, hub réinstallé). */
export function verifyRestoredBytes(bytes: Uint8Array, contentSha256: string) {
  return createHash('sha256').update(bytes).digest('hex') === contentSha256
}

export type CloudPurgeDocument = { id: string; schoolId: string; contentSha256: string; deletedAt: Date | null }
export type CloudPurgeState = { schoolId: string; documentId: string; contentSha256: string; replicatedAt: Date | null }
export type CloudObjectPurge = {
  schoolId: string
  contentSha256: string
  key: string
  /** Faux si aucune copie n'a jamais abouti : il n'y a pas d'objet à supprimer, seulement des états à nettoyer. */
  deleteObject: boolean
  /** Lignes d'état à retirer une fois l'objet supprimé (ou sans objet). */
  documentIds: string[]
}

/**
 * Objets cloud à retirer. La clé étant l'empreinte du contenu, un objet est partagé par tous les documents de la même
 * école et de même empreinte : on ne le supprime que si TOUS ces documents sont supprimés depuis plus longtemps que la
 * rétention (D12). Un seul document actif, ou supprimé depuis peu, le garde. Rejouable : une fois les états retirés,
 * le groupe ne ressort plus.
 */
export function planCloudObjectPurge(input: { documents: readonly CloudPurgeDocument[]; states: readonly CloudPurgeState[]; deletedBefore: Date }): CloudObjectPurge[] {
  const groups = new Map<string, CloudPurgeDocument[]>()
  for (const document of input.documents) {
    const groupKey = `${document.schoolId}/${document.contentSha256}`
    const list = groups.get(groupKey)
    if (list) list.push(document)
    else groups.set(groupKey, [document])
  }
  const statesByDocument = new Map(input.states.map((state) => [state.documentId, state]))

  const plan: CloudObjectPurge[] = []
  for (const group of groups.values()) {
    if (group.some((document) => !document.deletedAt || document.deletedAt.getTime() >= input.deletedBefore.getTime())) continue
    const withState = group.filter((document) => statesByDocument.has(document.id))
    if (withState.length === 0) continue
    const { schoolId, contentSha256 } = group[0]
    const key = buildCloudObjectKey(schoolId, contentSha256)
    if (!key) continue
    const deleteObject = withState.some((document) => {
      const state = statesByDocument.get(document.id)!
      return state.replicatedAt !== null && state.contentSha256 === contentSha256
    })
    plan.push({ schoolId, contentSha256, key, deleteObject, documentIds: withState.map((document) => document.id) })
  }
  return plan
}
