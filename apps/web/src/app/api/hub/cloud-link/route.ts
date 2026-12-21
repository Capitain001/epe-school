import * as v from 'valibot'
import { prisma } from '@/lib/prisma'
import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'
import { getHubIdentity } from '@/lib/hub/identity'
import { authAccess } from '@/services/auth'
import { parseCloudUrl } from '@/modules/sync/hubAuthPolicy'
import { submitHubEnrollmentToCloud } from '@/modules/sync/hubReplicator'
import { clearCloudSyncAuthPause, getCloudSyncRuntime } from '@/modules/sync/startCloudReplicationLoop'

const cors = { methods: 'GET, POST, OPTIONS' }

const linkBodySchema = v.object({
  code: v.pipe(v.string(), v.trim(), v.minLength(8), v.maxLength(64)),
})

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

/** État du lien hub → cloud pour l'école active (ADMIN uniquement, T1d-suite §4 & §7). */
export async function GET(request: Request) {
  const res = (body: unknown, status = 200) =>
    withCorsHeaders(request, Response.json(body, { status }), cors)

  const auth = await authAccess({ roles: ['ADMIN'] })
  if (!auth.data) return res({ error: auth.error }, auth.status)

  const cloudUrl = parseCloudUrl(process.env.EPE_CLOUD_URL)
  const identity = getHubIdentity()
  const cursor = cloudUrl
    ? await prisma.replicationCursor.findUnique({
        where: {
          schoolId_hubId_target_tier: {
            schoolId: auth.data.schoolId,
            hubId: identity.hubId,
            target: cloudUrl,
            tier: 0,
          },
        },
        select: { lastReplicatedSeq: true, lastAckAt: true },
      })
    : null

  const runtime = getCloudSyncRuntime(auth.data.schoolId)
  return res({
    configured: Boolean(cloudUrl),
    cloudUrl,
    hubId: identity.hubId,
    shortCode: identity.shortCode,
    linked: Boolean(cursor),
    lastReplicatedSeq: cursor ? Number(cursor.lastReplicatedSeq) : 0,
    lastAckAt: cursor?.lastAckAt ? cursor.lastAckAt.toISOString() : null,
    authPaused: runtime.authPaused,
    failures: runtime.failures,
    lastError: runtime.lastError,
  })
}

/** Soumet un code jetable (émis par le cloud) pour enrôler ce hub (ADMIN uniquement). */
export async function POST(request: Request) {
  const res = (body: unknown, status = 200) =>
    withCorsHeaders(request, Response.json(body, { status }), cors)

  const auth = await authAccess({ roles: ['ADMIN'] })
  if (!auth.data) return res({ error: auth.error }, auth.status)

  const cloudUrl = parseCloudUrl(process.env.EPE_CLOUD_URL)
  if (!cloudUrl) {
    return res({ error: 'Aucune adresse cloud (EPE_CLOUD_URL) configurée sur ce hub' }, 400)
  }

  const parsed = v.safeParse(linkBodySchema, await request.json().catch(() => null))
  if (!parsed.success) {
    return res({ error: parsed.issues[0]?.message ?? 'Code d’enrôlement invalide' }, 400)
  }

  const result = await submitHubEnrollmentToCloud({ cloudUrl, code: parsed.output.code })
  if ('error' in result) return res({ error: result.error }, result.status)

  clearCloudSyncAuthPause(result.data.schoolId)
  return res(result.data, 201)
}
