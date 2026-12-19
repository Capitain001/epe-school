// Classement pur des fichiers du disque pour la purge (D12) : testable sans base ni disque.
import { parseStoredFileKey } from '../../lib/storage/storageKeys.ts'
import { ORPHAN_GRACE_MS } from './constants.ts'

export type DocumentFileRef = { id: string; schoolId: string; path: string; deletedAt: Date | null }
export type DiskFile = { key: string; modifiedAt: Date }

export type PurgePlan = {
  /** Fichier d'un document supprimé depuis plus longtemps que la rétention : retiré du disque (la ligne reste). */
  removeDeleted: string[]
  /** Fichier sans ligne, plus ancien que la grâce (un envoi en cours ne doit pas être purgé) : retiré. */
  removeOrphans: string[]
  /** Temporaires d'écritures interrompues, plus anciens que la grâce : retirés. */
  removeTemporary: string[]
  /** Ligne active sans fichier : JAMAIS supprimée automatiquement, signalée dans le rapport. */
  missingFiles: { documentId: string; schoolId: string }[]
}

export function planDocumentPurge(input: { documents: DocumentFileRef[]; files: DiskFile[]; deletedBefore: Date; now: Date; isTemporary: (key: string) => boolean }): PurgePlan {
  const rowByPath = new Map(input.documents.map((doc) => [doc.path, doc]))
  const onDisk = new Set(input.files.map((file) => file.key))
  const graceLimit = input.now.getTime() - ORPHAN_GRACE_MS
  const plan: PurgePlan = { removeDeleted: [], removeOrphans: [], removeTemporary: [], missingFiles: [] }

  for (const file of input.files) {
    if (input.isTemporary(file.key)) {
      if (file.modifiedAt.getTime() < graceLimit) plan.removeTemporary.push(file.key)
      continue
    }
    if (parseStoredFileKey(file.key)?.family !== 'resources') continue // photos et bulletins : hors de cette purge
    const row = rowByPath.get(file.key)
    if (!row) {
      if (file.modifiedAt.getTime() < graceLimit) plan.removeOrphans.push(file.key)
    } else if (row.deletedAt && row.deletedAt < input.deletedBefore) {
      plan.removeDeleted.push(file.key)
    }
  }
  for (const doc of input.documents) {
    if (!doc.deletedAt && !onDisk.has(doc.path)) plan.missingFiles.push({ documentId: doc.id, schoolId: doc.schoolId })
  }
  return plan
}

/** Écarts entre le compteur enregistré et la somme des documents actifs : signalés, jamais corrigés en silence. */
export function findStorageDrift(recorded: { schoolId: string; usedStorage: number }[], actual: Map<string, number>) {
  const schools = new Set([...recorded.map((r) => r.schoolId), ...actual.keys()])
  const recordedBy = new Map(recorded.map((r) => [r.schoolId, r.usedStorage]))
  return [...schools]
    .map((schoolId) => ({ schoolId, recorded: recordedBy.get(schoolId) ?? 0, actual: actual.get(schoolId) ?? 0 }))
    .filter((row) => row.recorded !== row.actual)
}
