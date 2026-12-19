import * as v from 'valibot'
import { prisma } from '@/lib/prisma'
import { authAccess } from '@/services/auth'
import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'
import { findSyncReceipt, recordSyncReceipt } from '@/services/sync-receipt/server'

const cors = { methods: 'POST, OPTIONS' }
const uuid = v.pipe(v.string(), v.uuid('Identifiant invalide'))

const replicateBatchSchema = v.object({
  batchId: uuid,
  hubId: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(128)),
  schoolId: uuid,
  reset: v.boolean(),
  fromSeq: v.pipe(v.number(), v.integer(), v.minValue(0)),
  toSeq: v.pipe(v.number(), v.integer(), v.minValue(0)),
  changes: v.array(
    v.object({
      entity: v.string(),
      id: uuid,
      op: v.picklist(['UPSERT', 'REMOVE']),
      data: v.optional(v.record(v.string(), v.unknown())),
    }),
  ),
})

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

/**
 * Récepteur cloud de réplication hub → cloud (D16, D17, D18).
 * - Idempotent via `SyncReceipt(schoolId, deviceId = hubId, clientMutationId = batchId)`.
 * - Enregistre `ReplicationCursor(target = 'cloud')` pour marquer le hub actif (D16).
 */
export async function POST(request: Request) {
  const res = (body: unknown, status = 200) =>
    withCorsHeaders(request, Response.json(body, { status }), cors)

  const auth = await authAccess()
  if (!auth.data) return res({ error: auth.error }, auth.status)

  const parsed = v.safeParse(replicateBatchSchema, await request.json().catch(() => null))
  if (!parsed.success) return res({ error: parsed.issues[0]?.message ?? 'Lot invalide' }, 400)

  const batch = parsed.output
  if (batch.schoolId !== auth.data.schoolId) {
    return res({ error: 'École active différente' }, 409)
  }

  // D18 : rejeu idempotent par (schoolId, deviceId = hubId, clientMutationId = batchId)
  const existingReceipt = await findSyncReceipt(batch.schoolId, batch.hubId, batch.batchId)
  if (existingReceipt) {
    return res({ ok: true, ackedSeq: batch.toSeq, replayed: true, resetApplied: batch.reset })
  }

  await prisma.replicationCursor.upsert({
    where: {
      schoolId_hubId_target: {
        schoolId: batch.schoolId,
        hubId: batch.hubId,
        target: 'cloud',
      },
    },
    create: {
      schoolId: batch.schoolId,
      hubId: batch.hubId,
      target: 'cloud',
      lastReplicatedSeq: BigInt(batch.toSeq),
      lastAckAt: new Date(),
    },
    update: {
      lastReplicatedSeq: BigInt(batch.toSeq),
      lastAckAt: new Date(),
    },
  })

  await recordSyncReceipt({
    schoolId: batch.schoolId,
    deviceId: batch.hubId,
    clientMutationId: batch.batchId,
    resource: 'HUB_REPLICATION',
    outcome: 'APPLIED',
  })

  return res({
    ok: true,
    ackedSeq: batch.toSeq,
    replayed: false,
    resetApplied: batch.reset,
    receivedChanges: batch.changes.length,
  })
}
