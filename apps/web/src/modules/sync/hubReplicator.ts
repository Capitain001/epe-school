import 'server-only'
import crypto from 'node:crypto'
import { prisma } from '@/lib/prisma'
import { pullSyncChanges } from './pullSyncChanges'
import { REPLICATION_SYNC_ENTITIES } from './pullPolicy'
import { REPLICATION_BATCH_SIZE, shouldTriggerReplicationReset } from './replicationPolicy'

export interface HubReplicationResult {
  sentBatches: number
  sentChanges: number
  lastReplicatedSeq: number
  resetSent: boolean
}

/**
 * Réplicateur hub → cloud (D17, D18) :
 * - Réutilise la même projection `pullSyncChanges` (pas de second protocole).
 * - N'avance `ReplicationCursor.lastReplicatedSeq` qu'après accusé explicite du cloud.
 * - Détecte un hub recréé (`hubLastSeq < lastReplicatedSeq`) et envoie `reset: true`.
 */
export async function pushHubChangesToCloud(input: {
  schoolId: string
  hubId: string
  cloudUrl: string
  bearerToken: string
  fetch?: typeof fetch
}): Promise<HubReplicationResult> {
  const fetchImpl = input.fetch ?? globalThis.fetch
  const target = input.cloudUrl.replace(/\/+$/, '')

  const [hubCursor, repCursor] = await Promise.all([
    prisma.syncCursor.findUnique({
      where: { schoolId: input.schoolId },
      select: { lastSeq: true },
    }),
    prisma.replicationCursor.findUnique({
      where: {
        schoolId_hubId_target_tier: {
          schoolId: input.schoolId,
          hubId: input.hubId,
          target,
          tier: 0,
        },
      },
      select: { lastReplicatedSeq: true },
    }),
  ])

  const hubLastSeq = hubCursor ? Number(hubCursor.lastSeq) : 0
  let since = repCursor ? Number(repCursor.lastReplicatedSeq) : 0
  let resetPending = shouldTriggerReplicationReset({ hubLastSeq, lastReplicatedSeq: since })
  if (resetPending) since = 0

  let sentBatches = 0
  let sentChanges = 0
  let resetSent = false

  for (;;) {
    const page = await pullSyncChanges(
      { schoolId: input.schoolId, userId: input.hubId, isOwnershipScoped: false },
      since,
      REPLICATION_BATCH_SIZE,
      REPLICATION_SYNC_ENTITIES,
    )

    if (!resetPending && page.changes.length === 0 && page.nextSeq <= since) {
      break
    }

    const batchId = crypto.randomUUID()
    const res = await fetchImpl(`${target}/api/sync/replicate`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${input.bearerToken}`,
        'x-hub-id': input.hubId,
      },
      body: JSON.stringify({
        batchId,
        hubId: input.hubId,
        schoolId: input.schoolId,
        reset: resetPending,
        fromSeq: since,
        toSeq: page.nextSeq,
        changes: page.changes,
      }),
    })

    if (!res.ok) {
      throw new Error(`Réplication cloud refusée (${res.status})`)
    }

    const ack = (await res.json()) as { ackedSeq?: number }
    if (typeof ack.ackedSeq !== 'number' || ack.ackedSeq < page.nextSeq) {
      throw new Error('Accusé de réplication cloud invalide')
    }

    // D18 : curseur avancé uniquement après accusé explicite du cloud.
    await prisma.replicationCursor.upsert({
      where: {
        schoolId_hubId_target_tier: {
          schoolId: input.schoolId,
          hubId: input.hubId,
          target,
          tier: 0,
        },
      },
      create: {
        schoolId: input.schoolId,
        hubId: input.hubId,
        target,
        tier: 0,
        lastReplicatedSeq: BigInt(ack.ackedSeq),
        lastAckAt: new Date(),
      },
      update: {
        lastReplicatedSeq: BigInt(ack.ackedSeq),
        lastAckAt: new Date(),
      },
    })

    if (resetPending) resetSent = true
    resetPending = false
    sentBatches += 1
    sentChanges += page.changes.length
    since = ack.ackedSeq

    if (!page.hasMore) break
  }

  return {
    sentBatches,
    sentChanges,
    lastReplicatedSeq: since,
    resetSent,
  }
}
