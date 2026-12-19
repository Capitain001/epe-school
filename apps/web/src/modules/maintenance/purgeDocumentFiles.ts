import 'server-only'
import { isTemporaryKey, listStoredFiles, removeStoredFile } from '@/lib/storage/storedFiles'
import { findStorageDrift, planDocumentPurge } from '@/services/document/purge.policy'
import { getActiveDocumentBytesBySchool, listDocumentFileRefs } from '@/services/document/server'
import { listRecordedStorageUsage } from '@/services/school-usage/server'

/**
 * Purge des fichiers de pièces jointes (D12) : retire les fichiers de documents supprimés depuis plus de 30 jours,
 * les orphelins (au-delà d'une heure de grâce) et les temporaires périmés. Les lignes sans fichier et les écarts du
 * compteur de stockage sont SIGNALÉS, jamais corrigés en silence.
 */
export async function purgeDocumentFiles(now: Date, deletedBefore: Date) {
  const [documents, files] = await Promise.all([listDocumentFileRefs(), listStoredFiles('schools')])
  const plan = planDocumentPurge({ documents, files, deletedBefore, now, isTemporary: isTemporaryKey })

  for (const key of [...plan.removeDeleted, ...plan.removeOrphans, ...plan.removeTemporary]) await removeStoredFile(key)

  const drift = findStorageDrift(await listRecordedStorageUsage(), await getActiveDocumentBytesBySchool())
  return {
    removedDeletedFiles: plan.removeDeleted.length,
    removedOrphanFiles: plan.removeOrphans.length,
    removedTemporaryFiles: plan.removeTemporary.length,
    missingFiles: plan.missingFiles,
    storageDrift: drift,
  }
}
