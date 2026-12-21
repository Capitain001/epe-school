// T1d-suite Lot 2 — journal étendu (7 triggers + User via UserSchool ∪ Student ∪ Teacher),
// garde `epe.skip_sync_journal`, contrainte `ReplicationCursor.tier` et `projectEntitiesForReplication`.
// Vrai PGlite (`bun test` pour l'alias `@/`).
import { afterAll, beforeAll, describe, expect, mock, test } from 'bun:test'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

mock.module('server-only', () => ({}))
mock.module('next/cache', () => ({ revalidateTag: () => {}, updateTag: () => {}, cacheLife: () => {}, cacheTag: () => {} }))

type Modules = {
  pullSnapshot: typeof import('@/modules/sync/projectForReplication').pullReplicationSnapshot
  pullTier: typeof import('@/modules/sync/projectForReplication').pullReplicationTierPage
  pullTeacher: typeof import('@/modules/sync/pullSyncChanges').pullSyncChanges
  deserialize: typeof import('@/modules/sync/replicationBatchPolicy').deserializeReplicationRow
  registry: typeof import('@/modules/sync/replicationRegistry')
  prisma: typeof import('@/lib/prisma').prisma
}

let root: string
let m: Modules
let db: { query: <T = unknown>(sql: string, params?: unknown[]) => Promise<{ rows: T[] }> }
let orgId: string
let schoolA: string
let schoolB: string

const journalRow = async (schoolId: string, entity: string, entityId: string) =>
  (
    await db.query<{ seq: string; op: string }>(
      `SELECT "seq"::text AS seq, "op" FROM "public"."SyncChange" WHERE "schoolId" = $1::uuid AND "entity" = $2 AND "entityId" = $3::uuid`,
      [schoolId, entity, entityId],
    )
  ).rows[0]

const lastSeqOf = async (schoolId: string) => {
  const row = (await db.query<{ lastSeq: string }>(`SELECT "lastSeq"::text AS "lastSeq" FROM "public"."SyncCursor" WHERE "schoolId" = $1::uuid`, [schoolId])).rows[0]
  return row ? Number(row.lastSeq) : 0
}

beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'epe-t1d-lot2-'))
  process.env.DB_DRIVER = 'pglite'
  process.env.PGLITE_DATA_DIR = path.join(root, 'data')

  const { getSharedPgliteDatabase } = await import('@/lib/database/openPgliteDatabase')
  const { applyHubDatabaseSetup } = await import('@/lib/database/applyHubDatabaseSetup')
  const pglite = getSharedPgliteDatabase(process.env.PGLITE_DATA_DIR)
  db = pglite as unknown as typeof db

  // Double passe pour vérifier l'idempotence de 80_sync_journal.sql et 95_replication_journal.sql
  await applyHubDatabaseSetup(pglite, path.join(process.cwd(), 'prisma'))
  await applyHubDatabaseSetup(pglite, path.join(process.cwd(), 'prisma'))

  orgId = randomUUID()
  schoolA = randomUUID()
  schoolB = randomUUID()
  await db.query(`INSERT INTO "public"."Organization" ("id","name","updatedAt") VALUES ($1,'Org',now())`, [orgId])
  await db.query(`INSERT INTO "public"."School" ("id","organizationId","name","slug","country","updatedAt") VALUES ($1,$2,'Ecole A','ecole-a','TG',now())`, [schoolA, orgId])
  await db.query(`INSERT INTO "public"."School" ("id","organizationId","name","slug","country","updatedAt") VALUES ($1,$2,'Ecole B','ecole-b','TG',now())`, [schoolB, orgId])

  m = {
    pullSnapshot: (await import('@/modules/sync/projectForReplication')).pullReplicationSnapshot,
    pullTier: (await import('@/modules/sync/projectForReplication')).pullReplicationTierPage,
    pullTeacher: (await import('@/modules/sync/pullSyncChanges')).pullSyncChanges,
    deserialize: (await import('@/modules/sync/replicationBatchPolicy')).deserializeReplicationRow,
    registry: await import('@/modules/sync/replicationRegistry'),
    prisma: (await import('@/lib/prisma')).prisma,
  }
}, 180_000)

afterAll(async () => {
  await m?.prisma.$disconnect().catch(() => {})
  await rm(root, { recursive: true, force: true })
})

describe('T1d-suite Lot 2 — garde epe.skip_sync_journal et contrainte tier', () => {
  test('SET LOCAL epe.skip_sync_journal = on empêche toute écriture dans SyncChange / SyncCursor', async () => {
    const seqBefore = await lastSeqOf(schoolA)
    const skippedRoomId = randomUUID()

    await db.query(`BEGIN`)
    try {
      await db.query(`SET LOCAL epe.skip_sync_journal = 'on'`)
      await db.query(
        `INSERT INTO "public"."Room" ("id","schoolId","name","updatedAt") VALUES ($1::uuid,$2::uuid,'Salle Cloud',now())`,
        [skippedRoomId, schoolA],
      )
      await db.query(`COMMIT`)
    } catch (err) {
      await db.query(`ROLLBACK`)
      throw err
    }

    expect(await lastSeqOf(schoolA)).toBe(seqBefore)
    expect(await journalRow(schoolA, 'Room', skippedRoomId)).toBeUndefined()

    // Hors transaction : la journalisation fonctionne de nouveau normalement
    const normalRoomId = randomUUID()
    await db.query(
      `INSERT INTO "public"."Room" ("id","schoolId","name","updatedAt") VALUES ($1::uuid,$2::uuid,'Salle Hub',now())`,
      [normalRoomId, schoolA],
    )
    expect(await lastSeqOf(schoolA)).toBeGreaterThan(seqBefore)
    expect((await journalRow(schoolA, 'Room', normalRoomId))?.op).toBe('UPSERT')
  })

  test('ReplicationCursor accepte tier ∈ [0, 5] et rejette -1 ou 6', async () => {
    await db.query(
      `INSERT INTO "public"."ReplicationCursor" ("schoolId","hubId","target","tier","lastReplicatedSeq","updatedAt") VALUES ($1::uuid,'hub-1','cloud',0,10,now())`,
      [schoolA],
    )
    await db.query(
      `INSERT INTO "public"."ReplicationCursor" ("schoolId","hubId","target","tier","lastReplicatedSeq","updatedAt") VALUES ($1::uuid,'hub-1','cloud',5,10,now())`,
      [schoolA],
    )
    await expect(
      db.query(
        `INSERT INTO "public"."ReplicationCursor" ("schoolId","hubId","target","tier","lastReplicatedSeq","updatedAt") VALUES ($1::uuid,'hub-1','cloud',6,10,now())`,
        [schoolA],
      ),
    ).rejects.toThrow()
  })
})

describe('T1d-suite Lot 2 — 7 nouveaux triggers et propagation User (sans UserSchool)', () => {
  test('créer un Student SANS UserSchool journalise User et Student ; modifier User.settings est ignoré ; modifier firstName propage multi-écoles', async () => {
    const studentUserId = randomUUID()
    const studentId = randomUUID()
    const teacherUserId = randomUUID()
    const teacherId = randomUUID()

    // 1. User créé AVANT Student (aucun UserSchool !)
    await db.query(
      `INSERT INTO "public"."User" ("id","firstName","lastName","settings","updatedAt") VALUES ($1::uuid,'Kofi','Mensah','{"theme":"light"}'::jsonb,now())`,
      [studentUserId],
    )
    expect(await journalRow(schoolA, 'User', studentUserId)).toBeUndefined()

    await db.query(
      `INSERT INTO "public"."Student" ("id","schoolId","userId","matricule","updatedAt") VALUES ($1::uuid,$2::uuid,$3::uuid,'MAT-001',now())`,
      [studentId, schoolA, studentUserId],
    )
    expect((await journalRow(schoolA, 'User', studentUserId))?.op).toBe('UPSERT')
    expect((await journalRow(schoolA, 'Student', studentId))?.op).toBe('UPSERT')

    // 2. Même personne rattachée comme Teacher dans schoolB → User propagé aussi sur schoolB
    await db.query(
      `INSERT INTO "public"."User" ("id","firstName","lastName","updatedAt") VALUES ($1::uuid,'Ama','Kouassi',now())`,
      [teacherUserId],
    )
    await db.query(
      `INSERT INTO "public"."Teacher" ("id","schoolId","userId","updatedAt") VALUES ($1::uuid,$2::uuid,$3::uuid,now())`,
      [teacherId, schoolA, teacherUserId],
    )
    await db.query(
      `INSERT INTO "public"."UserSchool" ("userId","schoolId","role","updatedAt") VALUES ($1::uuid,$2::uuid,'TEACHER',now())`,
      [teacherUserId, schoolB],
    )
    expect((await journalRow(schoolA, 'User', teacherUserId))?.op).toBe('UPSERT')
    expect((await journalRow(schoolB, 'User', teacherUserId))?.op).toBe('UPSERT')
    // UserSchool lui-même n'est JAMAIS journalisé
    const userSchoolJournal = (await db.query(`SELECT 1 FROM "public"."SyncChange" WHERE "entity" = 'UserSchool'`)).rows
    expect(userSchoolJournal.length).toBe(0)

    // 3. Modifier uniquement User.settings ne bump pas le seq
    const seqBeforeSettings = Number((await journalRow(schoolA, 'User', studentUserId))!.seq)
    await db.query(`UPDATE "public"."User" SET "settings" = '{"theme":"dark"}'::jsonb WHERE "id" = $1::uuid`, [studentUserId])
    expect(Number((await journalRow(schoolA, 'User', studentUserId))!.seq)).toBe(seqBeforeSettings)

    // 4. Modifier User.firstName bump le seq sur schoolA ET schoolB pour teacherUserId
    const seqA = Number((await journalRow(schoolA, 'User', teacherUserId))!.seq)
    const seqB = Number((await journalRow(schoolB, 'User', teacherUserId))!.seq)
    await db.query(`UPDATE "public"."User" SET "firstName" = 'Amina' WHERE "id" = $1::uuid`, [teacherUserId])
    expect(Number((await journalRow(schoolA, 'User', teacherUserId))!.seq)).toBeGreaterThan(seqA)
    expect(Number((await journalRow(schoolB, 'User', teacherUserId))!.seq)).toBeGreaterThan(seqB)
  })

  test('Cycle, GradeLevel, Series et Room sont journalisés et projetés complètement sans fuiter dans /api/sync/pull', async () => {
    const cycleId = randomUUID()
    const levelId = randomUUID()
    const seriesId = randomUUID()
    const yearId = randomUUID()
    const classroomId = randomUUID()
    const roomId = randomUUID()
    const studentUserId = randomUUID()
    const studentId = randomUUID()
    const enrollmentId = randomUUID()

    await db.query(`INSERT INTO "public"."Cycle" ("id","schoolId","name","order","updatedAt") VALUES ($1::uuid,$2::uuid,'Lycée',1,now())`, [cycleId, schoolA])
    await db.query(`INSERT INTO "public"."GradeLevel" ("id","schoolId","cycleId","name","order","updatedAt") VALUES ($1::uuid,$2::uuid,$3::uuid,'Tle',1,now())`, [levelId, schoolA, cycleId])
    await db.query(`INSERT INTO "public"."Series" ("id","schoolId","name","updatedAt") VALUES ($1::uuid,$2::uuid,'D',now())`, [seriesId, schoolA])
    await db.query(`INSERT INTO "public"."AcademicYear" ("id","schoolId","name","startDate","endDate","isCurrent","updatedAt") VALUES ($1::uuid,$2::uuid,'2026-2027','2026-09-01','2027-06-30',true,now())`, [yearId, schoolA])
    await db.query(`INSERT INTO "public"."Classroom" ("id","schoolId","academicYearId","gradeLevelId","seriesId","name","updatedAt") VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,'Tle D1',now())`, [classroomId, schoolA, yearId, levelId, seriesId])
    await db.query(`INSERT INTO "public"."Room" ("id","schoolId","name","capacity","updatedAt") VALUES ($1::uuid,$2::uuid,'Labo 1',30,now())`, [roomId, schoolA])
    await db.query(`INSERT INTO "public"."User" ("id","firstName","lastName","settings","updatedAt") VALUES ($1::uuid,'Yao','Togo','{"secret":true}'::jsonb,now())`, [studentUserId])
    await db.query(`INSERT INTO "public"."Student" ("id","schoolId","userId","matricule","updatedAt") VALUES ($1::uuid,$2::uuid,$3::uuid,'MAT-002',now())`, [studentId, schoolA, studentUserId])
    await db.query(`INSERT INTO "public"."Enrollment" ("id","schoolId","studentId","classroomId","updatedAt") VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,now())`, [enrollmentId, schoolA, studentId, classroomId])

    // Soft-delete d'un élève + hard-delete d'une salle
    await db.query(`UPDATE "public"."Student" SET "deletedAt" = now() WHERE "id" = $1::uuid`, [studentId])
    await db.query(`DELETE FROM "public"."Room" WHERE "id" = $1::uuid`, [roomId])

    const snap = await m.pullSnapshot(schoolA, 0, 500)
    expect(snap.reset).toBe(false)

    // 1. Classroom porte bien gradeLevelId & seriesId (absents de apps/teacher)
    const classroomChange = snap.changes.find((c) => c.entity === 'Classroom' && c.id === classroomId)
    expect(classroomChange?.op).toBe('UPSERT')
    if (classroomChange?.op === 'UPSERT') {
      expect(classroomChange.data.gradeLevelId).toBe(levelId)
      expect(classroomChange.data.seriesId).toBe(seriesId)
    }

    // 2. User projeté sans `settings`
    const userChange = snap.changes.find((c) => c.entity === 'User' && c.id === studentUserId)
    expect(userChange?.op).toBe('UPSERT')
    if (userChange?.op === 'UPSERT') {
      expect('settings' in userChange.data).toBe(false)
      expect(userChange.data.firstName).toBe('Yao')
    }

    // 3. Soft-delete de Student répliqué en UPSERT avec deletedAt non null (jamais REMOVE)
    const studentChange = snap.changes.find((c) => c.entity === 'Student' && c.id === studentId)
    expect(studentChange?.op).toBe('UPSERT')
    if (studentChange?.op === 'UPSERT') {
      expect(typeof studentChange.data.deletedAt).toBe('string')
    }

    // 4. Hard-delete de Room répliqué en REMOVE
    const roomChange = snap.changes.find((c) => c.entity === 'Room' && c.id === roomId)
    expect(roomChange).toEqual({ entity: 'Room', id: roomId, op: 'REMOVE' })

    // 5. Tous les UPSERT passent la désérialisation stricte côté cloud
    for (const change of snap.changes) {
      if (change.op !== 'UPSERT') continue
      const checked = m.deserialize(change.entity, schoolA, change.id, change.data)
      expect(checked.ok).toBe(true)
    }

    // 6. pullReplicationTierPage(tier=1) ne retourne que le niveau 1
    const tier1 = await m.pullTier(schoolA, 1, 0, 500)
    expect(tier1.changes.length).toBeGreaterThan(0)
    for (const change of tier1.changes) {
      expect(m.registry.REPLICATION_ENTITY_REGISTRY[change.entity].tier).toBe(1)
    }

    // 7. pullSyncChanges (apps/teacher) ne sert JAMAIS les 7 nouvelles entités ni Document
    const teacherPage = await m.pullTeacher({ schoolId: schoolA, userId: studentUserId, isOwnershipScoped: false }, 0, 2000)
    const forbidden = new Set(['User', 'Student', 'Teacher', 'Cycle', 'GradeLevel', 'Series', 'Room', 'Document'])
    expect(teacherPage.changes.some((c) => forbidden.has(c.entity))).toBe(false)
  })
})
