import 'server-only'
import { prisma } from '@/lib/prisma'
import { getHubIdentity } from '@/lib/hub/identity'
import { startSingleFlightInterval, type SingleFlightHandle } from '@/lib/scheduling/singleFlightInterval'
import { triggerFileReplicationNow } from '@/modules/document/startFileReplicationLoop'
import { parseCloudUrl } from './hubAuthPolicy'
import { HubReplicationHttpError, pushHubChangesToCloud } from './hubReplicator'
import { computeReplicationBackoffMs } from './replicationPolicy'

/** Un tour toutes les 30 s : le backoff par école (D18) décide des reprises après erreur. */
export const CLOUD_REPLICATION_INTERVAL_MS = 30_000

export interface SchoolCloudSyncRuntime {
  failures: number
  lastAttemptAt: number | null
  authPaused: boolean
  lastError: string | null
}

type GlobalCloudLoop = {
  __cloudReplicationLoop?: SingleFlightHandle
  __cloudReplicationRuntime?: Map<string, SchoolCloudSyncRuntime>
}

const getGlobalCloud = () => globalThis as unknown as GlobalCloudLoop

function getRuntimeMap(): Map<string, SchoolCloudSyncRuntime> {
  const g = getGlobalCloud()
  if (!g.__cloudReplicationRuntime) g.__cloudReplicationRuntime = new Map()
  return g.__cloudReplicationRuntime
}

export function getCloudSyncRuntime(schoolId: string): SchoolCloudSyncRuntime {
  return (
    getRuntimeMap().get(schoolId) ?? {
      failures: 0,
      lastAttemptAt: null,
      authPaused: false,
      lastError: null,
    }
  )
}

export function clearCloudSyncAuthPause(schoolId: string) {
  getRuntimeMap().delete(schoolId)
}

/** Exécute un tour de réplication pour toutes les écoles liées au cloud configuré. */
export async function runCloudReplicationTick(options: { cloudUrl?: string; now?: Date } = {}) {
  const cloudUrl = options.cloudUrl ?? parseCloudUrl(process.env.EPE_CLOUD_URL)
  if (!cloudUrl) return { enabled: false, schoolsProcessed: 0 }

  const now = options.now ?? new Date()
  const hubId = getHubIdentity().hubId
  const linked = await prisma.replicationCursor.findMany({
    where: { hubId, target: cloudUrl, tier: 0 },
    select: { schoolId: true },
  })

  const runtimeMap = getRuntimeMap()
  let schoolsProcessed = 0

  for (const { schoolId } of linked) {
    const state = runtimeMap.get(schoolId) ?? {
      failures: 0,
      lastAttemptAt: null,
      authPaused: false,
      lastError: null,
    }
    if (state.authPaused) continue
    if (state.failures > 0 && state.lastAttemptAt !== null) {
      const retryAt = state.lastAttemptAt + computeReplicationBackoffMs(state.failures)
      if (now.getTime() < retryAt) continue
    }

    schoolsProcessed += 1
    try {
      const result = await pushHubChangesToCloud({ schoolId, cloudUrl, hubId, now })
      runtimeMap.set(schoolId, { failures: 0, lastAttemptAt: now.getTime(), authPaused: false, lastError: null })

      if (result.sentBatches > 0) {
        console.log(
          `[replication-cloud] ecole=${schoolId} lots=${result.sentBatches} lignes=${result.sentChanges} seq=${result.lastReplicatedSeq} mode=${result.strategy}`,
        )
      }
      // Coordination T2b (§6) : déclenche le handle single-flight unique de copie de fichiers S3
      if (result.hasDocumentChanges) {
        triggerFileReplicationNow()
      }
    } catch (error) {
      if (error instanceof HubReplicationHttpError && (error.status === 401 || error.status === 403)) {
        runtimeMap.set(schoolId, {
          failures: state.failures + 1,
          lastAttemptAt: now.getTime(),
          authPaused: true,
          lastError: error.message,
        })
        console.error(`[replication-cloud] ecole=${schoolId} arrêtée (${error.status}) : ${error.message}`)
        continue
      }
      const message = error instanceof Error ? error.message : 'erreur inconnue'
      runtimeMap.set(schoolId, {
        failures: state.failures + 1,
        lastAttemptAt: now.getTime(),
        authPaused: false,
        lastError: message,
      })
      console.error(`[replication-cloud] ecole=${schoolId} échec #${state.failures + 1} : ${message}`)
    }
  }

  return { enabled: true, schoolsProcessed }
}

/**
 * Boucle planifiée de réplication des lignes hub → cloud (T1d-suite §6).
 * Une seule par processus (garde sur `globalThis`), inactive sans `EPE_CLOUD_URL` valide.
 */
export function startCloudReplicationLoop() {
  const g = getGlobalCloud()
  const cloudUrl = parseCloudUrl(process.env.EPE_CLOUD_URL)
  if (g.__cloudReplicationLoop || !cloudUrl) return null

  const handle = startSingleFlightInterval(
    async () => {
      await runCloudReplicationTick({ cloudUrl })
    },
    CLOUD_REPLICATION_INTERVAL_MS,
    (error) => console.error('[replication-cloud] tour interrompu :', error instanceof Error ? error.message : 'erreur inconnue'),
  )
  g.__cloudReplicationLoop = handle
  void handle.runNow()
  return handle
}
