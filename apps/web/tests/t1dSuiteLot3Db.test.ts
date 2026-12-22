// T1d-suite Lot 3 — côté cloud sur vrai PGlite :
// enrôlement par code jetable + Ed25519, activation/révocation (1 hub ACTIVE/école),
// applicateur complet POST /api/sync/replicate (niveaux 1→5, epe.skip_sync_journal,
// contraintes 30_academic.sql / 40_timetable.sql, SchoolMetricsSnapshot, idempotence, RESET).
import { afterAll, beforeAll, describe, expect, mock, test } from 'bun:test'
import { generateKeyPairSync, randomUUID, sign } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

mock.module('server-only', () => ({}))
mock.module('next/cache', () => ({ revalidateTag: () => {}, updateTag: () => {}, cacheLife: () => {}, cacheTag: () => {} }))

type Modules = {
  enroll: typeof import('@/modules/sync/hubEnrollment')
  applyBatch: typeof import('@/modules/sync/applyReplicationBatch').applyReplicationBatch
  auth: typeof import('@/modules/sync/hubAuthPolicy')
  prisma: typeof import('@/lib/prisma').prisma
}

function makeKeypair() {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
  const spki = publicKey.export({ type: 'spki', format: 'der' })
  const publicKeyHex = spki.subarray(spki.length - 32).toString('hex')
  return { privateKey, privateKeyPem, publicKeyHex }
}

let root: string
let m: Modules
let db: { query: <T = unknown>(sql: string, params?: unknown[]) => Promise<{ rows: T[] }> }
let schoolA: string
let schoolB: string
let adminA: string
const hub1Key = makeKeypair()
const hub2Key = makeKeypair()

function signEnroll(hubId: string, code: string, keypair: ReturnType<typeof makeKeypair>, nowMs: number) {
  const codeHash = m.auth.hashEnrollmentCode(code)
  const msg = m.auth.buildHubEnrollMessage({ hubId, codeHash, timestampMs: nowMs })
  return sign(null, Buffer.from(msg, 'utf8'), keypair.privateKey).toString('hex')
}

async function sendSignedBatch(
  batch: Parameters<Modules['applyBatch']>[0]['batch'],
  keypair: ReturnType<typeof makeKeypair>,
  now = new Date(),
  override?: Partial<{ rawBody: string; signatureHeader: string; timestampHeader: string }>,
) {
  const rawBody = override?.rawBody ?? JSON.stringify(batch)
  const headers = m.auth.signHubReplicateRequest({
    hubId: batch.hubId,
    schoolId: batch.schoolId,
    timestampMs: now.getTime(),
    body: rawBody,
    privateKeyPem: keypair.privateKeyPem,
  })
  return m.applyBatch({
    rawBody,
    batch,
    hubIdHeader: headers['x-hub-id'],
    timestampHeader: override?.timestampHeader ?? headers['x-hub-timestamp'],
    signatureHeader: override?.signatureHeader ?? headers['x-hub-signature'],
    now,
  })
}

beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'epe-t1d-lot3-'))
  process.env.DB_DRIVER = 'pglite'
  process.env.PGLITE_DATA_DIR = path.join(root, 'data')

  const { getSharedPgliteDatabase } = await import('@/lib/database/openPgliteDatabase')
  const { applyHubDatabaseSetup } = await import('@/lib/database/applyHubDatabaseSetup')
  const pglite = getSharedPgliteDatabase(process.env.PGLITE_DATA_DIR)
  db = pglite as unknown as typeof db
  await applyHubDatabaseSetup(pglite, path.join(process.cwd(), 'prisma'))

  const orgId = randomUUID()
  schoolA = randomUUID()
  schoolB = randomUUID()
  adminA = randomUUID()

  await db.query(`INSERT INTO "public"."Organization" ("id","name","updatedAt") VALUES ($1,'Org Cloud',now())`, [orgId])
  await db.query(`INSERT INTO "public"."School" ("id","organizationId","name","slug","country","updatedAt") VALUES ($1,$2,'Ecole A','ecole-a','TG',now())`, [schoolA, orgId])
  await db.query(`INSERT INTO "public"."School" ("id","organizationId","name","slug","country","updatedAt") VALUES ($1,$2,'Ecole B','ecole-b','TG',now())`, [schoolB, orgId])
  await db.query(`INSERT INTO "public"."User" ("id","firstName","lastName","updatedAt") VALUES ($1::uuid,'Admin','Cloud',now())`, [adminA])
  await db.query(`INSERT INTO "public"."UserSchool" ("userId","schoolId","role","updatedAt") VALUES ($1::uuid,$2::uuid,'ADMIN',now())`, [adminA, schoolA])
  // Une salle sur schoolB pour vérifier l'isolation du RESET
  await db.query(`INSERT INTO "public"."Room" ("id","schoolId","name","updatedAt") VALUES ($1::uuid,$2::uuid,'Salle B Intacte',now())`, [randomUUID(), schoolB])

  // Nettoie le journal initial créé par le seed ci-dessus pour vérifier `epe.skip_sync_journal`
  await db.query(`DELETE FROM "public"."SyncChange"`)
  await db.query(`DELETE FROM "public"."SyncCursor"`)

  m = {
    enroll: await import('@/modules/sync/hubEnrollment'),
    applyBatch: (await import('@/modules/sync/applyReplicationBatch')).applyReplicationBatch,
    auth: await import('@/modules/sync/hubAuthPolicy'),
    prisma: (await import('@/lib/prisma')).prisma,
  }
}, 180_000)

afterAll(async () => {
  await m?.prisma.$disconnect().catch(() => {})
  await rm(root, { recursive: true, force: true })
})

describe('T1d-suite Lot 3 — enrôlement hub par code jetable + Ed25519 (§4.2)', () => {
  test('cycle complet : code jetable, usage unique, expiration, 1 seul hub ACTIVE par école, révocation', async () => {
    const now = new Date('2026-12-21T16:00:00.000Z')
    const issued = await m.enroll.issueHubEnrollmentCode({ schoolId: schoolA, createdById: adminA, now })

    // 1. Code expiré refusé
    const expired = await m.enroll.enrollHubWithCode({
      code: issued.code,
      hubId: 'hub-1',
      publicKeyHex: hub1Key.publicKeyHex,
      timestampRaw: String(now.getTime() + 20 * 60_000),
      signatureHex: signEnroll('hub-1', issued.code, hub1Key, now.getTime() + 20 * 60_000),
      now: new Date(now.getTime() + 20 * 60_000),
    })
    expect('error' in expired && expired.status).toBe(401)

    // 2. Enrôlement valide → PENDING
    const ok = await m.enroll.enrollHubWithCode({
      code: issued.code,
      hubId: 'hub-1',
      publicKeyHex: hub1Key.publicKeyHex,
      timestampRaw: String(now.getTime()),
      signatureHex: signEnroll('hub-1', issued.code, hub1Key, now.getTime()),
      now,
    })
    expect('data' in ok && ok.data.status).toBe('PENDING')
    expect('data' in ok && ok.data.schoolId).toBe(schoolA)

    // 3. Même code réutilisé → refusé (401)
    const reused = await m.enroll.enrollHubWithCode({
      code: issued.code,
      hubId: 'hub-2',
      publicKeyHex: hub2Key.publicKeyHex,
      timestampRaw: String(now.getTime()),
      signatureHex: signEnroll('hub-2', issued.code, hub2Key, now.getTime()),
      now,
    })
    expect('error' in reused && reused.status).toBe(401)

    // 4. Un hub PENDING ne peut pas encore répliquer (401)
    const pendingRes = await sendSignedBatch(
      { batchId: randomUUID(), hubId: 'hub-1', schoolId: schoolA, tier: 0, reset: false, fromSeq: 0, toSeq: 1, changes: [] },
      hub1Key,
      now,
    )
    expect(pendingRes.ok).toBe(false)
    if (!pendingRes.ok) expect(pendingRes.status).toBe(401)

    // 5. Activation de hub-1 → ACTIVE ; un 2e hub ne peut pas être activé simultanément (409)
    const act1 = await m.enroll.activateHubEnrollmentForSchool(schoolA, 'hub-1')
    expect('data' in act1 && act1.data.status).toBe('ACTIVE')

    const code2 = await m.enroll.issueHubEnrollmentCode({ schoolId: schoolA, createdById: adminA, now })
    await m.enroll.enrollHubWithCode({
      code: code2.code,
      hubId: 'hub-2',
      publicKeyHex: hub2Key.publicKeyHex,
      timestampRaw: String(now.getTime()),
      signatureHex: signEnroll('hub-2', code2.code, hub2Key, now.getTime()),
      now,
    })
    const conflict = await m.enroll.activateHubEnrollmentForSchool(schoolA, 'hub-2')
    expect('error' in conflict && conflict.status).toBe(409)

    // 6. Révocation de hub-1 → 401 sur réplication, puis hub-2 activable
    await m.enroll.revokeHubEnrollmentForSchool(schoolA, 'hub-1', now)
    const revokedRes = await sendSignedBatch(
      { batchId: randomUUID(), hubId: 'hub-1', schoolId: schoolA, tier: 0, reset: false, fromSeq: 0, toSeq: 1, changes: [] },
      hub1Key,
      now,
    )
    expect(revokedRes.ok).toBe(false)
    if (!revokedRes.ok) expect(revokedRes.status).toBe(401)

    const act2 = await m.enroll.activateHubEnrollmentForSchool(schoolA, 'hub-2')
    expect('data' in act2 && act2.data.status).toBe('ACTIVE')
  })
})

describe('T1d-suite Lot 3 — applicateur cloud, contraintes SQL, idempotence et RESET (§3, §4, §5)', () => {
  const nowIso = '2026-12-21T16:00:00.000Z'
  const year1Id = randomUUID()
  const year2Id = randomUUID()
  const term1Id = randomUUID()
  const cycleId = randomUUID()
  const levelId = randomUUID()
  const subjectId = randomUUID()
  const classroomId = randomUUID()
  const studentUserId = randomUUID()
  const studentId = randomUUID()
  const enrollmentId = randomUUID()
  const evalId = randomUUID()
  const gradeId = randomUUID()
  const period1Id = randomUUID()
  const period2Id = randomUUID()
  const docId = randomUUID()

  test('applique un lot multi-niveaux dans le désordre + SchoolMetricsSnapshot sans écrire dans SyncChange cloud, et rejoue de façon idempotente', async () => {
    const batchId = randomUUID()
    const batch = {
      batchId,
      hubId: 'hub-2',
      schoolId: schoolA,
      tier: 0,
      reset: false,
      fromSeq: 0,
      toSeq: 15,
      changes: [
        // Volontairement dans le désordre (enfants avant parents !)
        {
          entity: 'Grade',
          id: gradeId,
          op: 'UPSERT' as const,
          data: { id: gradeId, schoolId: schoolA, evaluationId: evalId, enrollmentId, score: 17.5, status: 'GRADED', remark: 'Très bien', createdAt: nowIso, updatedAt: nowIso },
        },
        {
          entity: 'Document',
          id: docId,
          op: 'UPSERT' as const,
          data: {
            id: docId,
            schoolId: schoolA,
            resourceType: 'STUDENT',
            resourceId: studentId,
            uploadedById: adminA,
            name: 'acte.pdf',
            title: null,
            path: `schools/${schoolA}/resources/STUDENT/${studentId}/${docId}.pdf`,
            type: 'GENERAL',
            mimeType: 'application/pdf',
            sizeBytes: 1024,
            contentSha256: 'a'.repeat(64),
            createdAt: nowIso,
            deletedAt: null,
          },
        },
        {
          entity: 'Evaluation',
          id: evalId,
          op: 'UPSERT' as const,
          data: { id: evalId, schoolId: schoolA, classroomId, subjectId, termId: term1Id, type: 'DEVOIR', title: 'Devoir 1', coefficient: 2, maxScore: 20, heldAt: '2026-10-15T00:00:00.000Z', isLocked: false, createdAt: nowIso, updatedAt: nowIso, deletedAt: null },
        },
        {
          entity: 'Enrollment',
          id: enrollmentId,
          op: 'UPSERT' as const,
          data: { id: enrollmentId, schoolId: schoolA, studentId, classroomId, status: 'ACTIVE', movementType: 'NEW_ENROLLMENT', isRepeater: false, enrolledAt: nowIso, leftAt: null, finalDecision: null, createdAt: nowIso, updatedAt: nowIso, deletedAt: null },
        },
        {
          entity: 'Classroom',
          id: classroomId,
          op: 'UPSERT' as const,
          data: { id: classroomId, schoolId: schoolA, academicYearId: year1Id, gradeLevelId: levelId, seriesId: null, mainTeacherId: null, name: '6e A', maxStudents: 45, createdAt: nowIso, updatedAt: nowIso, deletedAt: null },
        },
        {
          entity: 'Student',
          id: studentId,
          op: 'UPSERT' as const,
          data: { id: studentId, schoolId: schoolA, userId: studentUserId, matricule: 'ELV-100', status: 'ACTIVE', createdAt: nowIso, updatedAt: nowIso, deletedAt: null },
        },
        {
          entity: 'GradeLevel',
          id: levelId,
          op: 'UPSERT' as const,
          data: { id: levelId, schoolId: schoolA, cycleId, name: '6e', order: 1, createdAt: nowIso, updatedAt: nowIso },
        },
        {
          entity: 'Term',
          id: term1Id,
          op: 'UPSERT' as const,
          data: { id: term1Id, schoolId: schoolA, academicYearId: year1Id, name: 'T1', startDate: '2026-09-01T00:00:00.000Z', endDate: '2027-06-30T00:00:00.000Z', createdAt: nowIso, updatedAt: nowIso },
        },
        {
          entity: 'AcademicYear',
          id: year1Id,
          op: 'UPSERT' as const,
          data: { id: year1Id, schoolId: schoolA, name: '2026-2027', startDate: '2026-09-01T00:00:00.000Z', endDate: '2027-06-30T00:00:00.000Z', isCurrent: true, createdAt: nowIso, updatedAt: nowIso },
        },
        {
          entity: 'Cycle',
          id: cycleId,
          op: 'UPSERT' as const,
          data: { id: cycleId, schoolId: schoolA, name: 'Collège', order: 1, createdAt: nowIso, updatedAt: nowIso },
        },
        {
          entity: 'Subject',
          id: subjectId,
          op: 'UPSERT' as const,
          data: { id: subjectId, schoolId: schoolA, name: 'Maths', code: 'MATH', isOptional: false, createdAt: nowIso, updatedAt: nowIso },
        },
        {
          entity: 'TimePeriod',
          id: period1Id,
          op: 'UPSERT' as const,
          data: { id: period1Id, schoolId: schoolA, label: 'M1', order: 1, startTime: '07:30', endTime: '08:25', isBreak: false, createdAt: nowIso, updatedAt: nowIso },
        },
        {
          entity: 'TimePeriod',
          id: period2Id,
          op: 'UPSERT' as const,
          data: { id: period2Id, schoolId: schoolA, label: 'M2', order: 2, startTime: '08:25', endTime: '09:20', isBreak: false, createdAt: nowIso, updatedAt: nowIso },
        },
        {
          entity: 'User',
          id: studentUserId,
          op: 'UPSERT' as const,
          data: { id: studentUserId, firstName: 'Afi', lastName: 'Koffi', sex: 'FEMALE', dateOfBirth: null, birthPlace: null, nationality: 'TG', avatarUrl: null, createdAt: nowIso, updatedAt: nowIso, deletedAt: null },
        },
      ],
      metricsSnapshot: {
        activeEnrollments: 1,
        totalReceiptsCents: 2500000,
        totalUnpaidCents: 500000,
        computedAt: nowIso,
      },
    }

    const res = await sendSignedBatch(batch, hub2Key)
    expect(res).toMatchObject({ ok: true, ackedSeq: 15, replayed: false, appliedUpserts: 14, appliedDeletes: 0, metricsUpdated: true })

    // Vérification : aucune ligne écrite dans SyncChange côté cloud (`epe.skip_sync_journal = 'on'`)
    expect((await db.query(`SELECT 1 FROM "public"."SyncChange"`)).rows.length).toBe(0)

    // Vérification : note et agrégat finance bien persistés
    const grade = (await db.query<{ score: number }>(`SELECT "score" FROM "public"."Grade" WHERE "id" = $1::uuid`, [gradeId])).rows[0]
    expect(grade?.score).toBe(17.5)
    const snap = (await db.query<{ totalReceiptsCents: string }>(`SELECT "totalReceiptsCents"::text AS "totalReceiptsCents" FROM "public"."SchoolMetricsSnapshot" WHERE "schoolId" = $1::uuid`, [schoolA])).rows[0]
    expect(snap?.totalReceiptsCents).toBe('2500000')

    // Rejeu idempotent du même batchId
    const replay = await sendSignedBatch(batch, hub2Key)
    expect(replay).toMatchObject({ ok: true, ackedSeq: 15, replayed: true, appliedUpserts: 0 })
  })

  test('gère les contraintes SQL 30_academic.sql (bascule isCurrent + rétrécissement année/Term) et 40_timetable.sql (permutation TimePeriod)', async () => {
    const res = await sendSignedBatch(
      {
        batchId: randomUUID(),
        hubId: 'hub-2',
        schoolId: schoolA,
        tier: 0,
        reset: false,
        fromSeq: 15,
        toSeq: 22,
        changes: [
          // Bascule isCurrent vers year2 + rétrécissement de year1 ET term1
          {
            entity: 'AcademicYear',
            id: year2Id,
            op: 'UPSERT',
            data: { id: year2Id, schoolId: schoolA, name: '2027-2028', startDate: '2027-09-01T00:00:00.000Z', endDate: '2028-06-30T00:00:00.000Z', isCurrent: true, createdAt: nowIso, updatedAt: nowIso },
          },
          {
            entity: 'AcademicYear',
            id: year1Id,
            op: 'UPSERT',
            data: { id: year1Id, schoolId: schoolA, name: '2026-2027', startDate: '2026-09-01T00:00:00.000Z', endDate: '2027-05-31T00:00:00.000Z', isCurrent: false, createdAt: nowIso, updatedAt: nowIso },
          },
          {
            entity: 'Term',
            id: term1Id,
            op: 'UPSERT',
            data: { id: term1Id, schoolId: schoolA, academicYearId: year1Id, name: 'T1', startDate: '2026-09-01T00:00:00.000Z', endDate: '2027-05-31T00:00:00.000Z', createdAt: nowIso, updatedAt: nowIso },
          },
          // Permutation complète des 2 TimePeriod (order, label et horaires échangés !)
          {
            entity: 'TimePeriod',
            id: period1Id,
            op: 'UPSERT',
            data: { id: period1Id, schoolId: schoolA, label: 'M2', order: 2, startTime: '08:25', endTime: '09:20', isBreak: false, createdAt: nowIso, updatedAt: nowIso },
          },
          {
            entity: 'TimePeriod',
            id: period2Id,
            op: 'UPSERT',
            data: { id: period2Id, schoolId: schoolA, label: 'M1', order: 1, startTime: '07:30', endTime: '08:25', isBreak: false, createdAt: nowIso, updatedAt: nowIso },
          },
        ],
      },
      hub2Key,
    )
    expect(res).toMatchObject({ ok: true, ackedSeq: 22, appliedUpserts: 5 })

    const currentYears = (await db.query<{ id: string }>(`SELECT "id" FROM "public"."AcademicYear" WHERE "schoolId" = $1::uuid AND "isCurrent" = true`, [schoolA])).rows
    expect(currentYears.map((y) => y.id)).toEqual([year2Id])

    const p1 = (await db.query<{ label: string; order: number }>(`SELECT "label","order" FROM "public"."TimePeriod" WHERE "id" = $1::uuid`, [period1Id])).rows[0]
    expect(p1).toEqual({ label: 'M2', order: 2 })
  })

  test('refuse signature falsifiée, horodatage périmé ou tentative cross-tenant', async () => {
    const batch = { batchId: randomUUID(), hubId: 'hub-2', schoolId: schoolA, tier: 0, reset: false, fromSeq: 22, toSeq: 23, changes: [] }
    const badSig = await sendSignedBatch(batch, hub1Key) // mauvaise clé !
    expect(badSig.ok).toBe(false)
    if (!badSig.ok) expect(badSig.status).toBe(401)

    const stale = await sendSignedBatch(batch, hub2Key, new Date(), { timestampHeader: String(Date.now() - 10 * 60_000) })
    expect(stale.ok).toBe(false)
    if (!stale.ok) expect(stale.status).toBe(401)

    const crossTenant = await sendSignedBatch(
      {
        batchId: randomUUID(),
        hubId: 'hub-2',
        schoolId: schoolA,
        tier: 0,
        reset: false,
        fromSeq: 22,
        toSeq: 23,
        changes: [
          {
            entity: 'Room',
            id: randomUUID(),
            op: 'UPSERT',
            data: { id: randomUUID(), schoolId: schoolB, name: 'Injection', capacity: 10, createdAt: nowIso, updatedAt: nowIso },
          },
        ],
      },
      hub2Key,
    )
    expect(crossTenant.ok).toBe(false)
    if (!crossTenant.ok) expect(crossTenant.status).toBe(400)
  })

  test('RESET supprime les 19 tables de schoolA (5→1), sans toucher schoolB, User ni UserSchool de l’ADMIN cloud', async () => {
    const res = await sendSignedBatch(
      {
        batchId: randomUUID(),
        hubId: 'hub-2',
        schoolId: schoolA,
        tier: 0,
        reset: true,
        fromSeq: 0,
        toSeq: 0,
        changes: [],
      },
      hub2Key,
    )
    expect(res).toMatchObject({ ok: true, resetApplied: true })

    // schoolA vidée
    expect((await db.query(`SELECT 1 FROM "public"."Grade" WHERE "schoolId" = $1::uuid`, [schoolA])).rows.length).toBe(0)
    expect((await db.query(`SELECT 1 FROM "public"."Classroom" WHERE "schoolId" = $1::uuid`, [schoolA])).rows.length).toBe(0)
    expect((await db.query(`SELECT 1 FROM "public"."AcademicYear" WHERE "schoolId" = $1::uuid`, [schoolA])).rows.length).toBe(0)

    // schoolB intacte
    expect((await db.query(`SELECT 1 FROM "public"."Room" WHERE "schoolId" = $1::uuid`, [schoolB])).rows.length).toBe(1)

    // User global ET UserSchool de l'ADMIN cloud 100 % intacts
    expect((await db.query(`SELECT 1 FROM "public"."User" WHERE "id" = $1::uuid`, [studentUserId])).rows.length).toBe(1)
    expect((await db.query(`SELECT 1 FROM "public"."UserSchool" WHERE "userId" = $1::uuid AND "schoolId" = $2::uuid`, [adminA, schoolA])).rows.length).toBe(1)
  })
})
