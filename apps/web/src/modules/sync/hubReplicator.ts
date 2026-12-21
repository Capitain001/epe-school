import 'server-only'
import crypto from 'node:crypto'
import { prisma } from '@/lib/prisma'
import { getHubIdentity } from '@/lib/hub/identity'
import { collectSchoolMetricsSnapshot } from './collectSchoolMetrics'
import {
  buildHubEnrollMessage,
  hashEnrollmentCode,
  signHubReplicateRequest,
} from './hubAuthPolicy'
import {
  pullReplicationSnapshot,
  pullReplicationTierPage,
} from './projectForReplication'
import {
  chooseDeliveryStrategy,
  orderChangesForApply,
  shouldRedrainParentTiers,
  type DeliveryStrategy,
  type ReplicationWireChange,
} from './replicationBatchPolicy'
import {
  FULL_REPLICATION_ENTITIES,
  REPLICATION_TIERS,
  type ReplicationTier,
} from './replicationRegistry'
import { REPLICATION_BATCH_SIZE, shouldTriggerReplicationReset } from './replicationPolicy'

const REPLICATE_TIMEOUT_MS = 30_000
const MAX_REDRAIN_PASSES = 5

export class HubReplicationHttpError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'HubReplicationHttpError'
    this.status = status
  }
}

export interface HubReplicationResult {
  sentBatches: number
  sentChanges: number
  lastReplicatedSeq: number
  resetSent: boolean
  hasDocumentChanges: boolean
  strategy: DeliveryStrategy
}

type OutgoingBatchBody = {
  batchId: string
  hubId: string
  schoolId: string
  tier: number
  reset: boolean
  fromSeq: number
  toSeq: number
  changes: ReplicationWireChange[]
  metricsSnapshot?: {
    activeEnrollments: number
    totalReceiptsCents: number
    totalUnpaidCents: number
    computedAt: string
  }
}

function resolvePrivateKeyPem(override?: string): string {
  if (override) return override
  return getHubIdentity().privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
}

async function readHubLastSeq(schoolId: string): Promise<number> {
  const cursor = await prisma.syncCursor.findUnique({
    where: { schoolId },
    select: { lastSeq: true },
  })
  return cursor ? Number(cursor.lastSeq) : 0
}

async function saveLocalTierCursor(
  schoolId: string,
  hubId: string,
  target: string,
  tier: number,
  ackedSeq: number,
  now: Date,
) {
  await prisma.replicationCursor.upsert({
    where: { schoolId_hubId_target_tier: { schoolId, hubId, target, tier } },
    create: { schoolId, hubId, target, tier, lastReplicatedSeq: BigInt(ackedSeq), lastAckAt: now },
    update: { lastReplicatedSeq: BigInt(ackedSeq), lastAckAt: now },
  })
}

async function postSignedBatch(input: {
  target: string
  body: OutgoingBatchBody
  privateKeyPem: string
  now: Date
  fetchImpl: typeof fetch
}): Promise<{ ackedSeq: number }> {
  const rawBody = JSON.stringify(input.body)
  const signedHeaders = signHubReplicateRequest({
    hubId: input.body.hubId,
    schoolId: input.body.schoolId,
    timestampMs: input.now.getTime(),
    body: rawBody,
    privateKeyPem: input.privateKeyPem,
  })

  const res = await input.fetchImpl(`${input.target}/api/sync/replicate`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...signedHeaders,
    },
    body: rawBody,
    signal: AbortSignal.timeout(REPLICATE_TIMEOUT_MS),
  })

  if (!res.ok) {
    const detail = await res.json().catch(() => null) as { error?: string } | null
    throw new HubReplicationHttpError(res.status, detail?.error ?? `Réplication cloud refusée (${res.status})`)
  }

  const ack = (await res.json()) as { ackedSeq?: number }
  if (typeof ack.ackedSeq !== 'number' || ack.ackedSeq < input.body.toSeq) {
    throw new Error('Accusé de réplication cloud invalide')
  }
  return { ackedSeq: ack.ackedSeq }
}

/**
 * Réplicateur hub → cloud signé Ed25519 (T1d-suite §3, §4, §6) :
 * - Régime normal (≤ 500 changements, sans RESET) : `SINGLE_SNAPSHOT`, un seul lot atomique 1 → 5 + agrégat finance.
 * - Rattrapage / RESET (> 500 changements ou hub recréé) : `TIERED_CATCHUP`, pagination par niveaux 1 → 5
 *   avec re-drainage automatique des niveaux parents si `SyncCursor.lastSeq` avance en cours de route.
 * - Curseur avancé uniquement après accusé explicite du cloud (D18).
 */
export async function pushHubChangesToCloud(input: {
  schoolId: string
  cloudUrl: string
  hubId?: string
  privateKeyPem?: string
  forceReset?: boolean
  includeMetrics?: boolean
  batchSize?: number
  now?: Date
  fetch?: typeof fetch
}): Promise<HubReplicationResult> {
  const fetchImpl = input.fetch ?? globalThis.fetch
  const target = input.cloudUrl.replace(/\/+$/, '')
  const hubId = input.hubId ?? getHubIdentity().hubId
  const privateKeyPem = resolvePrivateKeyPem(input.privateKeyPem)
  const batchSize = input.batchSize ?? REPLICATION_BATCH_SIZE
  const now = input.now ?? new Date()

  const [hubLastSeq, existingCursors] = await Promise.all([
    readHubLastSeq(input.schoolId),
    prisma.replicationCursor.findMany({
      where: { schoolId: input.schoolId, hubId, target },
      select: { tier: true, lastReplicatedSeq: true },
    }),
  ])

  const cursorByTier = new Map<number, number>(existingCursors.map((c) => [c.tier, Number(c.lastReplicatedSeq)]))
  const maxCursorSeq = existingCursors.reduce((max, c) => Math.max(max, Number(c.lastReplicatedSeq)), 0)
  const globalSince = cursorByTier.get(0) ?? 0

  const resetPending =
    Boolean(input.forceReset) ||
    shouldTriggerReplicationReset({ hubLastSeq, lastReplicatedSeq: maxCursorSeq })

  const pendingCount = resetPending
    ? batchSize + 1
    : await prisma.syncChange.count({
        where: {
          schoolId: input.schoolId,
          seq: { gt: BigInt(globalSince) },
          entity: { in: [...FULL_REPLICATION_ENTITIES] },
        },
      })

  const strategy = resetPending ? 'TIERED_CATCHUP' : chooseDeliveryStrategy({ totalPendingCount: pendingCount, batchSize })
  let sentBatches = 0
  let sentChanges = 0
  let resetSent = false
  let hasDocumentChanges = false

  // ─── Mode 1 : SINGLE_SNAPSHOT (delta ≤ batchSize, 1 seul lot atomique) ─────
  if (strategy === 'SINGLE_SNAPSHOT') {
    const page = await pullReplicationSnapshot(input.schoolId, globalSince, batchSize)
    if (page.changes.length === 0 && page.nextSeq <= globalSince && !input.includeMetrics) {
      return {
        sentBatches: 0,
        sentChanges: 0,
        lastReplicatedSeq: globalSince,
        resetSent: false,
        hasDocumentChanges: false,
        strategy,
      }
    }

    const ordered = orderChangesForApply(page.changes)
    const orderedChanges: ReplicationWireChange[] = [...ordered.upserts, ...ordered.hardDeletes]
    hasDocumentChanges = orderedChanges.some((c) => c.entity === 'Document')
    const metrics = await collectSchoolMetricsSnapshot(input.schoolId, now)

    const ack = await postSignedBatch({
      target,
      privateKeyPem,
      now,
      fetchImpl,
      body: {
        batchId: crypto.randomUUID(),
        hubId,
        schoolId: input.schoolId,
        tier: 0,
        reset: false,
        fromSeq: globalSince,
        toSeq: page.nextSeq,
        changes: orderedChanges,
        metricsSnapshot: {
          activeEnrollments: metrics.activeEnrollments,
          totalReceiptsCents: metrics.totalReceiptsCents,
          totalUnpaidCents: metrics.totalUnpaidCents,
          computedAt: metrics.computedAt,
        },
      },
    })

    await saveLocalTierCursor(input.schoolId, hubId, target, 0, ack.ackedSeq, now)
    return {
      sentBatches: 1,
      sentChanges: orderedChanges.length,
      lastReplicatedSeq: ack.ackedSeq,
      resetSent: false,
      hasDocumentChanges,
      strategy,
    }
  }

  // ─── Mode 2 : TIERED_CATCHUP (RESET ou rattrapage > batchSize, niveaux 1 → 5) ─
  if (resetPending) {
    await postSignedBatch({
      target,
      privateKeyPem,
      now,
      fetchImpl,
      body: {
        batchId: crypto.randomUUID(),
        hubId,
        schoolId: input.schoolId,
        tier: 0,
        reset: true,
        fromSeq: 0,
        toSeq: 0,
        changes: [],
      },
    })
    await prisma.replicationCursor.updateMany({
      where: { schoolId: input.schoolId, hubId, target },
      data: { lastReplicatedSeq: BigInt(0), lastAckAt: now },
    })
    cursorByTier.clear()
    sentBatches += 1
    resetSent = true
  }

  const tierSeq = new Map<ReplicationTier, number>()
  for (const tier of REPLICATION_TIERS) {
    tierSeq.set(tier, resetPending ? 0 : (cursorByTier.get(tier) ?? globalSince))
  }

  const drainTier = async (tier: ReplicationTier) => {
    let since = tierSeq.get(tier) ?? 0
    for (;;) {
      const page = await pullReplicationTierPage(input.schoolId, tier, since, batchSize)
      if (page.changes.length === 0 && page.nextSeq <= since) break

      if (page.changes.some((c) => c.entity === 'Document')) hasDocumentChanges = true

      const ack = await postSignedBatch({
        target,
        privateKeyPem,
        now,
        fetchImpl,
        body: {
          batchId: crypto.randomUUID(),
          hubId,
          schoolId: input.schoolId,
          tier,
          reset: false,
          fromSeq: since,
          toSeq: page.nextSeq,
          changes: page.changes,
        },
      })
      await saveLocalTierCursor(input.schoolId, hubId, target, tier, ack.ackedSeq, now)
      since = ack.ackedSeq
      tierSeq.set(tier, since)
      sentBatches += 1
      sentChanges += page.changes.length
      if (!page.hasMore) break
    }
  }

  let lastSeqSnapshot = await readHubLastSeq(input.schoolId)
  let redrainPasses = 0

  for (let idx = 0; idx < REPLICATION_TIERS.length; idx += 1) {
    const tier = REPLICATION_TIERS[idx]!
    if (tier > 1) {
      const currentHubSeq = await readHubLastSeq(input.schoolId)
      if (
        redrainPasses < MAX_REDRAIN_PASSES &&
        shouldRedrainParentTiers({
          currentTier: tier,
          hubLastSeqBeforeTier: lastSeqSnapshot,
          hubLastSeqNow: currentHubSeq,
        })
      ) {
        redrainPasses += 1
        lastSeqSnapshot = currentHubSeq
        for (let parentIdx = 0; parentIdx < idx; parentIdx += 1) {
          await drainTier(REPLICATION_TIERS[parentIdx]!)
        }
      }
    }
    await drainTier(tier)
  }

  // Finalisation : aligne le curseur global (tier = 0) et pousse l'agrégat finance
  const finalSeq = Math.max(
    lastSeqSnapshot,
    ...Array.from(tierSeq.values()),
  )
  const metrics = await collectSchoolMetricsSnapshot(input.schoolId, now)
  const finalAck = await postSignedBatch({
    target,
    privateKeyPem,
    now,
    fetchImpl,
    body: {
      batchId: crypto.randomUUID(),
      hubId,
      schoolId: input.schoolId,
      tier: 0,
      reset: false,
      fromSeq: globalSince,
      toSeq: finalSeq,
      changes: [],
      metricsSnapshot: {
        activeEnrollments: metrics.activeEnrollments,
        totalReceiptsCents: metrics.totalReceiptsCents,
        totalUnpaidCents: metrics.totalUnpaidCents,
        computedAt: metrics.computedAt,
      },
    },
  })
  await saveLocalTierCursor(input.schoolId, hubId, target, 0, finalAck.ackedSeq, now)
  sentBatches += 1

  return {
    sentBatches,
    sentChanges,
    lastReplicatedSeq: finalAck.ackedSeq,
    resetSent,
    hasDocumentChanges,
    strategy,
  }
}

/**
 * Envoie une demande d'enrôlement signée Ed25519 du hub vers le cloud (`POST /api/hub/enroll`)
 * avec le code jetable fourni par l'ADMIN, puis mémorise le lien d'école dans `ReplicationCursor(tier = 0)`.
 */
export async function submitHubEnrollmentToCloud(input: {
  cloudUrl: string
  code: string
  hubId?: string
  publicKeyHex?: string
  privateKeyPem?: string
  now?: Date
  fetch?: typeof fetch
}): Promise<{ data: { schoolId: string; hubId: string; shortCode: string; status: string } } | { error: string; status: number }> {
  const fetchImpl = input.fetch ?? globalThis.fetch
  const target = input.cloudUrl.replace(/\/+$/, '')
  const now = input.now ?? new Date()
  const identity = input.hubId && input.publicKeyHex ? null : getHubIdentity()
  const hubId = input.hubId ?? identity!.hubId
  const publicKeyHex = input.publicKeyHex ?? identity!.publicKeyHex
  const privateKeyPem = resolvePrivateKeyPem(input.privateKeyPem)

  const codeHash = hashEnrollmentCode(input.code)
  const message = buildHubEnrollMessage({ hubId, codeHash, timestampMs: now.getTime() })
  const privateKey = crypto.createPrivateKey(privateKeyPem)
  const signatureHex = crypto.sign(null, Buffer.from(message, 'utf8'), privateKey).toString('hex')

  const res = await fetchImpl(`${target}/api/hub/enroll`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-hub-timestamp': String(now.getTime()),
      'x-hub-signature': signatureHex,
    },
    body: JSON.stringify({ code: input.code, hubId, publicKeyHex }),
    signal: AbortSignal.timeout(REPLICATE_TIMEOUT_MS),
  })

  const payload = (await res.json().catch(() => null)) as
    | { schoolId?: string; hubId?: string; shortCode?: string; status?: string; error?: string }
    | null

  if (!res.ok || !payload?.schoolId) {
    return { error: payload?.error ?? `Enrôlement refusé (${res.status})`, status: res.status || 502 }
  }

  // Enregistre l'école liée côté hub (curseur tier = 0 initialisé à 0 sans écraser un lien existant)
  await prisma.replicationCursor.upsert({
    where: { schoolId_hubId_target_tier: { schoolId: payload.schoolId, hubId, target, tier: 0 } },
    create: { schoolId: payload.schoolId, hubId, target, tier: 0, lastReplicatedSeq: BigInt(0) },
    update: {},
  })

  return {
    data: {
      schoolId: payload.schoolId,
      hubId: payload.hubId ?? hubId,
      shortCode: payload.shortCode ?? '',
      status: payload.status ?? 'PENDING',
    },
  }
}
