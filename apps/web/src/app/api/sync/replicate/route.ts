import * as v from 'valibot'
import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'
import { applyReplicationBatch } from '@/modules/sync/applyReplicationBatch'

const cors = { methods: 'POST, OPTIONS' }
const uuid = v.pipe(v.string(), v.uuid('Identifiant invalide'))

const metricsSnapshotSchema = v.object({
  activeEnrollments: v.pipe(v.number(), v.integer(), v.minValue(0)),
  totalReceiptsCents: v.pipe(v.number(), v.integer(), v.minValue(0)),
  totalUnpaidCents: v.pipe(v.number(), v.integer(), v.minValue(0)),
  computedAt: v.pipe(v.string(), v.minLength(1)),
})

const replicateBatchSchema = v.object({
  batchId: uuid,
  hubId: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(128)),
  schoolId: uuid,
  tier: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(5)), 0),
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
  metricsSnapshot: v.optional(metricsSnapshotSchema),
})

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

/**
 * Récepteur cloud de réplication hub → cloud (T1d-suite §3, §4, §5) :
 * - Authentifié par signature Ed25519 du hub (`HubEnrollment` en état `ACTIVE`, sans session Better Auth).
 * - Idempotent via `SyncReceipt(schoolId, deviceId = hubId, clientMutationId = batchId)`.
 * - Applique `RESET`, upserts par niveau 1 → 5, suppressions dures 5 → 1 et `SchoolMetricsSnapshot`
 *   dans une transaction atomique avec `SET LOCAL epe.skip_sync_journal = 'on'`.
 */
export async function POST(request: Request) {
  const res = (body: unknown, status = 200) =>
    withCorsHeaders(request, Response.json(body, { status }), cors)

  const rawBody = await request.text().catch(() => '')
  let jsonBody: unknown = null
  try {
    jsonBody = rawBody ? JSON.parse(rawBody) : null
  } catch {
    return res({ error: 'Corps JSON invalide' }, 400)
  }

  const parsed = v.safeParse(replicateBatchSchema, jsonBody)
  if (!parsed.success) return res({ error: parsed.issues[0]?.message ?? 'Lot invalide' }, 400)

  const result = await applyReplicationBatch({
    rawBody,
    batch: parsed.output,
    hubIdHeader: request.headers.get('x-hub-id'),
    timestampHeader: request.headers.get('x-hub-timestamp'),
    signatureHeader: request.headers.get('x-hub-signature'),
  })

  if (!result.ok) return res({ error: result.error }, result.status)
  return res(result)
}
