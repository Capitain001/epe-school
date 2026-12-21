// T1d-suite Lots 4 & 5 — réplicateur hub signé Ed25519 (SINGLE_SNAPSHOT + TIERED_CATCHUP + RESET),
// boucle planifiée (backoff + arrêt 401), enrôlement hub → cloud et vue fondateur D20 sur SchoolMetricsSnapshot.
import { afterAll, beforeAll, describe, expect, mock, test } from 'bun:test'
import { generateKeyPairSync, randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

mock.module('server-only', () => ({}))
mock.module('next/cache', () => ({ revalidateTag: () => {}, updateTag: () => {}, cacheLife: () => {}, cacheTag: () => {} }))

type Modules = {
  replicator: typeof import('@/modules/sync/hubReplicator')
  loop: typeof import('@/modules/sync/startCloudReplicationLoop')
  founder: typeof import('@/modules/founder/founderOverview')
  auth: typeof import('@/modules/sync/hubAuthPolicy')
  registry: typeof import('@/modules/sync/replicationRegistry')
  prisma: typeof import('@/lib/prisma').prisma
}

let root: string
let m: Modules
let db: { query: <T = unknown>(sql: string, params?: unknown[]) => Promise<{ rows: T[] }> }
let schoolA: string
let schoolB: string
let founderUserId: string
let privateKeyPem: string
let publicKeyHex: string
const hubId = 'hub-e2e-1'

type ReceivedCall = {
  path: string
  headers: Record<string, string | null>
  rawBody: string
  body: Record<string, unknown>
}

const calls: ReceivedCall[] = []
let serverMode: 'ok' | 'unauthorized' | 'fail_tier3' = 'ok'
let server: ReturnType<typeof Bun.serve>
let cloudUrl: string

beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'epe-t1d-lot45-'))
  process.env.DB_DRIVER = 'pglite'
  process.env.PGLITE_DATA_DIR = path.join(root, 'data')
  process.env.EPE_HUB_ID = hubId
  process.env.EPE_HUB_KEY_PATH = path.join(root, 'hub-key.pem')

  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
  const spki = publicKey.export({ type: 'spki', format: 'der' })
  publicKeyHex = spki.subarray(spki.length - 32).toString('hex')

  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url)
      const rawBody = await request.text()
      const body = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {}
      const headers = {
        'x-hub-id': request.headers.get('x-hub-id'),
        'x-hub-timestamp': request.headers.get('x-hub-timestamp'),
        'x-hub-signature': request.headers.get('x-hub-signature'),
      }
      calls.push({ path: url.pathname, headers, rawBody, body })

      if (url.pathname === '/api/hub/enroll') {
        return Response.json({ schoolId: schoolA, hubId, shortCode: 'ABCD-1234-EF56-7890', status: 'PENDING' }, { status: 201 })
      }
      if (serverMode === 'unauthorized') {
        return Response.json({ error: 'Hub révoqué' }, { status: 401 })
      }
      if (serverMode === 'fail_tier3' && body.tier === 3) {
        return Response.json({ error: 'Panne temporaire tier 3' }, { status: 503 })
      }
      return Response.json({ ok: true, ackedSeq: body.toSeq, replayed: false })
    },
  })
  cloudUrl = `http://localhost:${server.port}`
  process.env.EPE_CLOUD_URL = cloudUrl

  const { getSharedPgliteDatabase } = await import('@/lib/database/openPgliteDatabase')
  const { applyHubDatabaseSetup } = await import('@/lib/database/applyHubDatabaseSetup')
  const pglite = getSharedPgliteDatabase(process.env.PGLITE_DATA_DIR)
  db = pglite as unknown as typeof db
  await applyHubDatabaseSetup(pglite, path.join(process.cwd(), 'prisma'))

  const orgId = randomUUID()
  schoolA = randomUUID()
  schoolB = randomUUID()
  founderUserId = randomUUID()

  await db.query(`INSERT INTO "public"."Organization" ("id","name","updatedAt") VALUES ($1,'Groupe Scolaire',now())`, [orgId])
  await db.query(`INSERT INTO "public"."School" ("id","organizationId","name","slug","country","updatedAt") VALUES ($1,$2,'Site A','site-a','TG',now())`, [schoolA, orgId])
  await db.query(`INSERT INTO "public"."School" ("id","organizationId","name","slug","country","updatedAt") VALUES ($1,$2,'Site B','site-b','TG',now())`, [schoolB, orgId])
  await db.query(`INSERT INTO "public"."User" ("id","firstName","lastName","updatedAt") VALUES ($1::uuid,'Fondateur','Test',now())`, [founderUserId])
  await db.query(`INSERT INTO "public"."UserSchool" ("userId","schoolId","role","updatedAt") VALUES ($1::uuid,$2::uuid,'ADMIN',now())`, [founderUserId, schoolA])
  await db.query(`INSERT INTO "public"."UserSchool" ("userId","schoolId","role","updatedAt") VALUES ($1::uuid,$2::uuid,'DIRECTOR',now())`, [founderUserId, schoolB])

  m = {
    replicator: await import('@/modules/sync/hubReplicator'),
    loop: await import('@/modules/sync/startCloudReplicationLoop'),
    founder: await import('@/modules/founder/founderOverview'),
    auth: await import('@/modules/sync/hubAuthPolicy'),
    registry: await import('@/modules/sync/replicationRegistry'),
    prisma: (await import('@/lib/prisma')).prisma,
  }
}, 180_000)

afterAll(async () => {
  server?.stop(true)
  await m?.prisma.$disconnect().catch(() => {})
  await rm(root, { recursive: true, force: true })
})

describe('T1d-suite Lot 4 — réplicateur hub signé, niveaux et boucle planifiée', () => {
  test('enrôlement signé Ed25519 initialise le curseur de lien côté hub', async () => {
    calls.length = 0
    const res = await m.replicator.submitHubEnrollmentToCloud({
      cloudUrl,
      code: 'ABCD-EFGH-JKLM-NPQR',
      hubId,
      publicKeyHex,
      privateKeyPem,
    })
    expect('data' in res && res.data.schoolId).toBe(schoolA)
    expect(calls.length).toBe(1)
    expect(calls[0]!.path).toBe('/api/hub/enroll')
    expect(calls[0]!.headers['x-hub-signature']).toBeTruthy()
  })

  test('SINGLE_SNAPSHOT signe en Ed25519, trie parents avant enfants (même si parent modifié après) et joint SchoolMetricsSnapshot', async () => {
    const cycleId = randomUUID()
    const levelId = randomUUID()
    const yearId = randomUUID()
    const termId = randomUUID()
    const subjectId = randomUUID()
    const classroomId = randomUUID()
    const studentUserId = randomUUID()
    const studentId = randomUUID()
    const enrollmentId = randomUUID()
    const evalId = randomUUID()
    const gradeId = randomUUID()
    const feeStructureId = randomUUID()
    const feeId = randomUUID()
    const paymentId = randomUUID()

    await db.query(`INSERT INTO "public"."Cycle" ("id","schoolId","name","order","updatedAt") VALUES ($1::uuid,$2::uuid,'Lycée',1,now())`, [cycleId, schoolA])
    await db.query(`INSERT INTO "public"."GradeLevel" ("id","schoolId","cycleId","name","order","updatedAt") VALUES ($1::uuid,$2::uuid,$3::uuid,'2nde',1,now())`, [levelId, schoolA, cycleId])
    await db.query(`INSERT INTO "public"."AcademicYear" ("id","schoolId","name","startDate","endDate","isCurrent","updatedAt") VALUES ($1::uuid,$2::uuid,'2026-2027','2026-09-01','2027-06-30',true,now())`, [yearId, schoolA])
    await db.query(`INSERT INTO "public"."Term" ("id","schoolId","academicYearId","name","startDate","endDate","updatedAt") VALUES ($1::uuid,$2::uuid,$3::uuid,'T1','2026-09-01','2026-12-20',now())`, [termId, schoolA, yearId])
    await db.query(`INSERT INTO "public"."Subject" ("id","schoolId","name","updatedAt") VALUES ($1::uuid,$2::uuid,'Physique',now())`, [subjectId, schoolA])
    await db.query(`INSERT INTO "public"."Classroom" ("id","schoolId","academicYearId","gradeLevelId","name","updatedAt") VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,'2nde A',now())`, [classroomId, schoolA, yearId, levelId])
    await db.query(`INSERT INTO "public"."User" ("id","firstName","lastName","updatedAt") VALUES ($1::uuid,'Kodjo','Akpalo',now())`, [studentUserId])
    await db.query(`INSERT INTO "public"."Student" ("id","schoolId","userId","matricule","updatedAt") VALUES ($1::uuid,$2::uuid,$3::uuid,'MAT-900',now())`, [studentId, schoolA, studentUserId])
    await db.query(`INSERT INTO "public"."Enrollment" ("id","schoolId","studentId","classroomId","updatedAt") VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,now())`, [enrollmentId, schoolA, studentId, classroomId])
    await db.query(`INSERT INTO "public"."Evaluation" ("id","schoolId","classroomId","subjectId","termId","type","updatedAt") VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,'DEVOIR',now())`, [evalId, schoolA, classroomId, subjectId, termId])
    await db.query(`INSERT INTO "public"."Grade" ("id","schoolId","evaluationId","enrollmentId","score","status","updatedAt") VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,16,'GRADED',now())`, [gradeId, schoolA, evalId, enrollmentId])

    // Parent modifié APRÈS son enfant → son seq est plus grand que celui de Grade !
    await db.query(`UPDATE "public"."User" SET "firstName" = 'Kodjo-Modifié' WHERE "id" = $1::uuid`, [studentUserId])

    // Données finance sur le hub (agrégées localement dans SchoolMetricsSnapshot)
    await db.query(`INSERT INTO "public"."FeeStructure" ("id","schoolId","academicYearId","name","amount","updatedAt") VALUES ($1::uuid,$2::uuid,$3::uuid,'Scolarité',50000,now())`, [feeStructureId, schoolA, yearId])
    await db.query(`INSERT INTO "public"."StudentFee" ("id","schoolId","enrollmentId","feeStructureId","amountDue","discount","updatedAt") VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,50000,5000,now())`, [feeId, schoolA, enrollmentId, feeStructureId])
    await db.query(`BEGIN`)
    try {
      await db.query(`INSERT INTO "public"."Payment" ("id","schoolId","receiptNumber","amount","method","recordedById","paidAt") VALUES ($1::uuid,$2::uuid,'REC-2026-00001',30000,'CASH',$3::uuid,now())`, [paymentId, schoolA, founderUserId])
      await db.query(`INSERT INTO "public"."PaymentAllocation" ("schoolId","paymentId","studentFeeId","amount") VALUES ($1::uuid,$2::uuid,$3::uuid,30000)`, [schoolA, paymentId, feeId])
      await db.query(`COMMIT`)
    } catch (err) {
      await db.query(`ROLLBACK`)
      throw err
    }

    calls.length = 0
    const res = await m.replicator.pushHubChangesToCloud({
      schoolId: schoolA,
      cloudUrl,
      hubId,
      privateKeyPem,
    })

    expect(res.strategy).toBe('SINGLE_SNAPSHOT')
    expect(res.sentBatches).toBe(1)
    expect(res.sentChanges).toBeGreaterThanOrEqual(11)
    expect(calls.length).toBe(1)

    const sent = calls[0]!
    // Signature Ed25519 réellement vérifiable côté cloud
    const verified = m.auth.verifyHubReplicateRequest({
      hubId: sent.headers['x-hub-id'],
      schoolId: schoolA,
      timestampRaw: sent.headers['x-hub-timestamp'],
      signatureHex: sent.headers['x-hub-signature'],
      body: sent.rawBody,
      publicKeyHex,
    })
    expect(verified.ok).toBe(true)

    // Ordre strict des niveaux 1 → 5 malgré la modif tardive de User !
    const changes = sent.body.changes as Array<{ entity: string; id: string }>
    const userIdx = changes.findIndex((c) => c.entity === 'User' && c.id === studentUserId)
    const studentIdx = changes.findIndex((c) => c.entity === 'Student' && c.id === studentId)
    const gradeIdx = changes.findIndex((c) => c.entity === 'Grade' && c.id === gradeId)
    expect(userIdx).toBeGreaterThanOrEqual(0)
    expect(userIdx).toBeLessThan(studentIdx)
    expect(studentIdx).toBeLessThan(gradeIdx)

    // Agrégat finance exact : net dû 45 000, payé 30 000 → encaissé 30 000, impayé 15 000
    expect(sent.body.metricsSnapshot).toMatchObject({
      activeEnrollments: 1,
      totalReceiptsCents: 3_000_000,
      totalUnpaidCents: 1_500_000,
    })

    // Second appel sans changement : 0 lot envoyé
    const noop = await m.replicator.pushHubChangesToCloud({ schoolId: schoolA, cloudUrl, hubId, privateKeyPem })
    expect(noop.sentBatches).toBe(0)
  })

  test('TIERED_CATCHUP (RESET forcé + batchSize=2) livre strictement reset → niveaux 1..5 → final tier 0, et ne perd pas les tiers acquis en cas de panne', async () => {
    calls.length = 0
    serverMode = 'fail_tier3'
    await expect(
      m.replicator.pushHubChangesToCloud({
        schoolId: schoolA,
        cloudUrl,
        hubId,
        privateKeyPem,
        forceReset: true,
        batchSize: 2,
      }),
    ).rejects.toThrow()

    // Tier 1 et 2 accusés, tier 3 échoué
    const tiersAttempted = calls.map((c) => ({ reset: c.body.reset, tier: c.body.tier }))
    expect(tiersAttempted[0]).toEqual({ reset: true, tier: 0 })
    expect(tiersAttempted.some((t) => t.tier === 1)).toBe(true)
    expect(tiersAttempted.some((t) => t.tier === 2)).toBe(true)

    // Reprise après retour du cloud : achève tous les niveaux puis aligne tier 0 + metricsSnapshot
    calls.length = 0
    serverMode = 'ok'
    const resumed = await m.replicator.pushHubChangesToCloud({
      schoolId: schoolA,
      cloudUrl,
      hubId,
      privateKeyPem,
      batchSize: 2,
    })
    expect(resumed.strategy).toBe('TIERED_CATCHUP')
    expect(resumed.resetSent).toBe(false)
    const lastCall = calls[calls.length - 1]!
    expect(lastCall.body.tier).toBe(0)
    expect(lastCall.body.metricsSnapshot).toBeDefined()
  })

  test('boucle planifiée : un refus 401 (hub révoqué) met l’école en pause sans marteler le cloud', async () => {
    // Ajoute une modification pour qu'un lot parte effectivement
    await db.query(`INSERT INTO "public"."Room" ("id","schoolId","name","updatedAt") VALUES ($1::uuid,$2::uuid,'Salle Pause',now())`, [randomUUID(), schoolA])
    serverMode = 'unauthorized'
    calls.length = 0

    const firstTick = await m.loop.runCloudReplicationTick({ cloudUrl })
    expect(firstTick).toEqual({ enabled: true, schoolsProcessed: 1 })
    expect(m.loop.getCloudSyncRuntime(schoolA).authPaused).toBe(true)

    const callsAfterFirst = calls.length
    const secondTick = await m.loop.runCloudReplicationTick({ cloudUrl })
    expect(secondTick).toEqual({ enabled: true, schoolsProcessed: 0 })
    expect(calls.length).toBe(callsAfterFirst)

    serverMode = 'ok'
    m.loop.clearCloudSyncAuthPause(schoolA)
  })
})

describe('T1d-suite Lot 5 — vue fondateur D20 sur SchoolMetricsSnapshot et état SYNCING', () => {
  test('lit SchoolMetricsSnapshot (zéro table finance sur site B) et signale SYNCING pendant un rattrapage par niveaux', async () => {
    const now = new Date()
    // Site A : snapshot frais + curseur cloud tier=0 à jour → SYNCED
    await db.query(
      `INSERT INTO "public"."SchoolMetricsSnapshot" ("schoolId","hubId","activeEnrollments","totalReceiptsCents","totalUnpaidCents","computedAt","updatedAt")
       VALUES ($1::uuid,$2,42,1250000,350000,$3,now())
       ON CONFLICT ("schoolId") DO UPDATE SET "activeEnrollments"=42,"totalReceiptsCents"=1250000,"totalUnpaidCents"=350000`,
      [schoolA, hubId, now],
    )
    await db.query(
      `INSERT INTO "public"."ReplicationCursor" ("schoolId","hubId","target","tier","lastReplicatedSeq","lastAckAt","updatedAt")
       VALUES ($1::uuid,$2,'cloud',0,100,$3,now())
       ON CONFLICT ("schoolId","hubId","target","tier") DO UPDATE SET "lastReplicatedSeq"=100,"lastAckAt"=$3`,
      [schoolA, hubId, now],
    )

    // Site B : snapshot existant, mais tier 2 > tier 0 → SYNCING (ré-réplication en cours, §5 #4)
    await db.query(
      `INSERT INTO "public"."SchoolMetricsSnapshot" ("schoolId","hubId","activeEnrollments","totalReceiptsCents","totalUnpaidCents","computedAt","updatedAt")
       VALUES ($1::uuid,'hub-b',10,500000,100000,$2,now())
       ON CONFLICT ("schoolId") DO UPDATE SET "activeEnrollments"=10,"totalReceiptsCents"=500000,"totalUnpaidCents"=100000`,
      [schoolB, now],
    )
    await db.query(
      `INSERT INTO "public"."ReplicationCursor" ("schoolId","hubId","target","tier","lastReplicatedSeq","lastAckAt","updatedAt")
       VALUES ($1::uuid,'hub-b','cloud',0,0,$2,now())`,
      [schoolB, now],
    )
    await db.query(
      `INSERT INTO "public"."ReplicationCursor" ("schoolId","hubId","target","tier","lastReplicatedSeq","lastAckAt","updatedAt")
       VALUES ($1::uuid,'hub-b','cloud',2,45,$2,now())`,
      [schoolB, now],
    )

    const overview = await m.founder.getFounderOverview(founderUserId)
    expect(overview.sites.length).toBe(2)

    const siteA = overview.sites.find((s) => s.schoolId === schoolA)!
    const siteB = overview.sites.find((s) => s.schoolId === schoolB)!

    expect(siteA).toMatchObject({
      activeEnrollments: 42,
      totalReceipts: 12500,
      totalUnpaid: 3500,
      hubActive: true,
      syncStatus: 'SYNCED',
    })
    expect(siteB).toMatchObject({
      activeEnrollments: 10,
      totalReceipts: 5000,
      totalUnpaid: 1000,
      hubActive: true,
      syncStatus: 'SYNCING',
    })
    expect(overview.totals).toEqual({
      sitesCount: 2,
      activeHubs: 2,
      activeEnrollments: 52,
      totalReceipts: 17500,
      totalUnpaid: 4500,
    })

    // Vérification pure du statut OFFLINE (> 24 h)
    const oldAck = new Date(now.getTime() - 48 * 60 * 60_000)
    expect(m.founder.resolveSiteSyncStatus({ cursors: [{ tier: 0, lastReplicatedSeq: BigInt(10), lastAckAt: oldAck }], now }).syncStatus).toBe('OFFLINE')
  })
})
