import 'server-only'
import { startSingleFlightInterval } from '@/lib/scheduling/singleFlightInterval'
import { s3Config } from '@/lib/storage/s3'
import { replicateDocumentFiles } from './replicateDocumentFiles'

/** Un tour par minute : le backoff par document (D18) décide de ce qui est réellement renvoyé. */
export const FILE_REPLICATION_INTERVAL_MS = 60_000

/**
 * Boucle de copie cloud des pièces jointes, côté hub. Une seule par processus (garde sur `globalThis`, comme le moniteur
 * mémoire) ; ne démarre pas sans stockage S3 valide. Un tour tourne aussi au démarrage pour reprendre ce qui restait.
 */
export function startFileReplicationLoop() {
  const globalForLoop = globalThis as unknown as { __fileReplicationLoop?: { stop: () => void } }
  if (globalForLoop.__fileReplicationLoop || !s3Config()) return null

  const handle = startSingleFlightInterval(
    async () => {
      const report = await replicateDocumentFiles()
      if (report.sent || report.failed) {
        console.log(`[replication-fichiers] envoyés=${report.sent} déjà présents=${report.alreadyThere} échecs=${report.failed}${report.unreachable ? ' (stockage injoignable)' : ''}`)
      }
    },
    FILE_REPLICATION_INTERVAL_MS,
    (error) => console.error('[replication-fichiers] tour interrompu :', error instanceof Error ? error.message : 'erreur inconnue'),
  )
  globalForLoop.__fileReplicationLoop = handle
  void handle.runNow()
  return handle
}
