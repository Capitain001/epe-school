import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import * as local from '../src/index.ts'

function createEmptyLocalDatabase(): local.LocalDatabase {
  const db = new DatabaseSync(':memory:')
  return {
    async query<TRow>({ sql, values }: local.SqlStatement) {
      return db.prepare(sql).all(...values) as TRow[]
    },
    async runInTransaction(statements) {
      db.exec('BEGIN')
      try {
        for (const { sql, values } of statements) db.prepare(sql).run(...values)
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },
  }
}

const date = '2026-12-07'
const initialChanges: local.SyncPullChange[] = [
  { entity: 'Classroom', id: 'c1', op: 'UPSERT', data: { id: 'c1', academicYearId: 'y1', name: '6e A' } },
  { entity: 'Subject', id: 'sub1', op: 'UPSERT', data: { id: 'sub1', name: 'Maths', code: 'MATH' } },
  {
    entity: 'TimePeriod',
    id: 'p1',
    op: 'UPSERT',
    data: { id: 'p1', label: 'M1', order: 1, startTime: '07:30', endTime: '08:25', isBreak: false },
  },
  {
    entity: 'TimetableSlot',
    id: 's1',
    op: 'UPSERT',
    data: { id: 's1', classroomId: 'c1', subjectId: 'sub1', teacherId: 't1', periodId: 'p1', dayOfWeek: 1 },
  },
  {
    entity: 'Enrollment',
    id: 'e1',
    op: 'UPSERT',
    data: {
      id: 'e1',
      classroomId: 'c1',
      studentId: 'st1',
      status: 'ACTIVE',
      matricule: 'M1',
      firstName: 'Ama',
      lastName: 'Démo',
      avatarUrl: null,
    },
  },
]

test('la mise à niveau est rejouable et sérialisée en parallèle', async () => {
  const db = createEmptyLocalDatabase()
  await Promise.all([local.upgradeLocalSchema(db), local.upgradeLocalSchema(db)])
  await local.upgradeLocalSchema(db)
  assert.equal(await local.countPendingOutboxOperations(db), 0)
  assert.equal(await local.getLocalSyncCursor(db), 0)
})

test("hors ligne, la saisie reste en file ; au retour du serveur elle part avant le pull incrémental", async () => {
  const db = createEmptyLocalDatabase()
  await local.upgradeLocalSchema(db)
  await db.runInTransaction(local.buildApplyPullPageStatements(initialChanges, 5))
  await local.recordAttendanceLocally(db, { enrollmentId: 'e1', slotId: 's1', date, status: 'ABSENT' })

  const offline: local.ApiFetch = async () => {
    throw new TypeError('réseau coupé')
  }
  await assert.rejects(local.synchronizeAttendance(db, offline, 'school'))
  const [row] = await local.getLocalAttendanceRows(db, 's1', date)
  assert.equal(row!.status, 'ABSENT')
  assert.equal(row!.pending, 1)

  const calls: string[] = []
  await local.synchronizeAttendance(
    db,
    async (path, init) => {
      calls.push(path)
      if (path === '/api/sync/push') {
        const [operation] = JSON.parse(String(init!.body)).operations
        assert.equal(operation.type, 'ATTENDANCE')
        return Response.json({
          results: [{ operationId: operation.operationId, rejectedReason: null, updatedAt: `${date}T08:00:00.000Z` }],
        })
      }
      return Response.json({ schoolId: 'school', reset: false, changes: [], nextSeq: 6, hasMore: false })
    },
    'school',
  )
  assert.deepEqual(calls, ['/api/sync/push', '/api/sync/pull?since=5&limit=500'])
  assert.equal(await local.countPendingOutboxOperations(db), 0)
  assert.equal(await local.getLocalSyncCursor(db), 6)
})

test('le pull paginé (hasMore) avance le curseur page par page et applique REMOVE', async () => {
  const db = createEmptyLocalDatabase()
  await local.upgradeLocalSchema(db)

  const seenSince: string[] = []
  await local.pullIncrementalSync(
    db,
    async (path) => {
      seenSince.push(path)
      if (path.includes('since=0')) {
        return Response.json({
          schoolId: 'school',
          reset: false,
          changes: initialChanges.slice(0, 3),
          nextSeq: 3,
          hasMore: true,
        })
      }
      if (path.includes('since=3')) {
        return Response.json({
          schoolId: 'school',
          reset: false,
          changes: initialChanges.slice(3),
          nextSeq: 5,
          hasMore: false,
        })
      }
      throw new Error(`Unexpected path: ${path}`)
    },
    'school',
    3,
  )

  assert.deepEqual(seenSince, ['/api/sync/pull?since=0&limit=3', '/api/sync/pull?since=3&limit=3'])
  assert.equal(await local.getLocalSyncCursor(db), 5)
  assert.equal((await local.getLocalRosterSlots(db, 1)).length, 1)

  // Un créneau réattribué à un autre enseignant revient en REMOVE
  await local.pullIncrementalSync(
    db,
    async () =>
      Response.json({
        schoolId: 'school',
        reset: false,
        changes: [{ entity: 'TimetableSlot', id: 's1', op: 'REMOVE' }],
        nextSeq: 6,
        hasMore: false,
      }),
    'school',
  )
  assert.equal((await local.getLocalRosterSlots(db, 1)).length, 0)
  assert.equal(await local.getLocalSyncCursor(db), 6)
})

test('RESET vide les tables synchronisées sans toucher à la file sortante et repart de 0', async () => {
  const db = createEmptyLocalDatabase()
  await local.upgradeLocalSchema(db)
  await db.runInTransaction(local.buildApplyPullPageStatements(initialChanges, 99))
  await local.recordAttendanceLocally(db, { enrollmentId: 'e1', slotId: 's1', date, status: 'LATE' })

  const paths: string[] = []
  await local.pullIncrementalSync(
    db,
    async (path) => {
      paths.push(path)
      if (path.includes('since=99')) {
        return Response.json({ schoolId: 'school', reset: true, changes: [], nextSeq: 0, hasMore: false })
      }
      return Response.json({ schoolId: 'school', reset: false, changes: initialChanges, nextSeq: 5, hasMore: false })
    },
    'school',
  )

  assert.deepEqual(paths, ['/api/sync/pull?since=99&limit=500', '/api/sync/pull?since=0&limit=500'])
  assert.equal(await local.getLocalSyncCursor(db), 5)
  // La saisie en attente dans outbox a survécu au RESET
  assert.equal(await local.countPendingOutboxOperations(db), 1)
})

test('un refus reste visible sur la ligne', async () => {
  const db = createEmptyLocalDatabase()
  await local.upgradeLocalSchema(db)
  await db.runInTransaction(local.buildApplyPullPageStatements(initialChanges, 5))
  await local.recordAttendanceLocally(db, { enrollmentId: 'e1', slotId: 's1', date, status: 'LATE' })
  const [sent] = await local.getPendingOutboxOperations(db)
  await local.markOutboxOperationRejected(db, sent!.operationId, 'Créneau non autorisé')
  const [row] = await local.getLocalAttendanceRows(db, 's1', date)
  assert.equal(row!.pending, 0)
  assert.equal(row!.rejectedReason, 'Créneau non autorisé')
})
