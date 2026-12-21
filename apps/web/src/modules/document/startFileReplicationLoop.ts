import 'server-only'
import { startSingleFlightInterval, type SingleFlightHandle } from '@/lib/scheduling/singleFlightInterval'
import { s3Config } from '@/lib/storage/s3'
import { replicateDocumentFiles } from './replicateDocumentFiles'

/** Un tour par minute : le backoff par document (D18) décide de ce qui est réellement renvoyé. */
export const FILE_REPLICATION_INTERVAL_MS = 60_000

const getGlobalLoop = () => globalThis as unknown as { __fileReplicationLoop?: SingleFlightHandle }

/**
 * Boucle de copie cloud des pièces jointes, côté hub. Une seule par processus (garde sur `globalThis`, comme le moniteur
 * mémoire) ; ne démarre pas sans stockage S3 valide. Un tour tourne aussi au démarrage pour reprendre ce qui restait.
 */
export function startFileReplicationLoop() {
  const globalForLoop = getGlobalLoop()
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

/**
 * Déclenche un passage immédiat sur le handle single-flight existant (appelé par `startCloudReplicationLoop`
 * après un lot touchant `Document`, sans jamais exécuter deux copies S3 en parallèle, T1d-suite §6).
 */
export function triggerFileReplicationNow() {
  const handle = getGlobalLoop().__fileReplicationLoop
  if (handle) void handle.runNow()
}
