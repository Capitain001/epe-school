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
