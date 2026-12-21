import 'server-only'
import { isTemporaryKey, listStoredFiles, removeStoredFile } from '@/lib/storage/storedFiles'
import { findStorageDrift, planDocumentPurge } from '@/services/document/purge.policy'
import { getActiveDocumentBytesBySchool, getDocumentFileRefs } from '@/services/document/server'
import { purgeCloudDocumentFiles, type CloudPurgeReport } from './purgeCloudDocumentFiles'
import { getRecordedStorageUsage } from '@/services/school-usage/server'

/**
 * Purge des fichiers de pièces jointes (D12) : retire les fichiers de documents supprimés depuis plus de 30 jours,
 * les orphelins (au-delà d'une heure de grâce) et les temporaires périmés. Les lignes sans fichier et les écarts du
 * compteur de stockage sont SIGNALÉS, jamais corrigés en silence.
 */
export async function purgeDocumentFiles(now: Date, deletedBefore: Date) {
  const [documents, files] = await Promise.all([getDocumentFileRefs(), listStoredFiles('schools')])
  const plan = planDocumentPurge({ documents, files, deletedBefore, now, isTemporary: isTemporaryKey })

  for (const key of [...plan.removeDeleted, ...plan.removeOrphans, ...plan.removeTemporary]) await removeStoredFile(key)

  // Copie cloud : jamais bloquante pour la purge locale (Internet absent = on réessaiera au prochain passage).
  const cloud: CloudPurgeReport = await purgeCloudDocumentFiles(deletedBefore).catch(() => ({ enabled: true, removedObjects: 0, cleanedStates: 0, failed: 1 }))

  const drift = findStorageDrift(await getRecordedStorageUsage(), await getActiveDocumentBytesBySchool())
  return {
    removedDeletedFiles: plan.removeDeleted.length,
    removedOrphanFiles: plan.removeOrphans.length,
    removedTemporaryFiles: plan.removeTemporary.length,
    missingFiles: plan.missingFiles,
    cloud,
    storageDrift: drift,
  }
}
