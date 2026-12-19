import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import * as local from '../src/index.ts'

function createInMemoryLocalDatabase(): local.LocalDatabase {
  const db = new DatabaseSync(':memory:')
  for (const migration of local.LOCAL_MIGRATIONS) for (const sql of migration.statements) db.exec(sql)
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

const base = { enrollmentId: 'e1', slotId: 's1', date: '2026-12-04' }

test('deux saisies du même pointage = une ligne et une opération', async () => {
  const db = createInMemoryLocalDatabase()
  await local.recordAttendanceLocally(db, { ...base, status: 'LATE', minutesLate: 5 })
  await local.recordAttendanceLocally(db, { ...base, status: 'PRESENT', minutesLate: 5 })
  const rows = await db.query<{ status: string; minutes_late: number | null }>({
    sql: 'SELECT status, minutes_late FROM attendance',
    values: [],
  })
  assert.deepEqual(rows.map(({ status, minutes_late }) => ({ status, minutes_late })), [
    { status: 'PRESENT', minutes_late: null },
  ])
  assert.equal((await local.getPendingOutboxOperations(db)).length, 1)
})

test("l'accusé d'une ancienne opération ne supprime pas la nouvelle saisie", async () => {
  const db = createInMemoryLocalDatabase()
  await local.recordAttendanceLocally(db, { ...base, status: 'ABSENT' })
  const [sent] = await local.getPendingOutboxOperations(db)
  await local.recordAttendanceLocally(db, { ...base, status: 'PRESENT' })
  await local.removeSyncedOutboxOperation(db, sent!.operationId)
  const [pending] = await local.getPendingOutboxOperations(db)
  assert.equal(pending!.payload.status, 'PRESENT')
})

test("une opération refusée n'est plus renvoyée", async () => {
  const db = createInMemoryLocalDatabase()
  await local.recordAttendanceLocally(db, { ...base, status: 'ABSENT' })
  const [sent] = await local.getPendingOutboxOperations(db)
  await local.markOutboxOperationRejected(db, sent!.operationId, 'Créneau non autorisé')
  assert.equal((await local.getPendingOutboxOperations(db)).length, 0)
})

test('une transaction en échec ne laisse rien', async () => {
  const db = createInMemoryLocalDatabase()
  await assert.rejects(local.recordAttendanceLocally(db, { ...base, status: 'X' as local.AttendanceStatus }))
  assert.equal((await local.getPendingOutboxOperations(db)).length, 0)
})

test('la synchro retire les acceptées et garde les non traitées', async () => {
  const db = createInMemoryLocalDatabase()
  await local.recordAttendanceLocally(db, { ...base, status: 'ABSENT' })
  await local.recordAttendanceLocally(db, { ...base, enrollmentId: 'e2', status: 'ABSENT' })
  const [first] = await local.getPendingOutboxOperations(db)
  await local.pushPendingAttendances(db, async () =>
    Response.json({
      results: [{ operationId: first!.operationId, rejectedReason: null, updatedAt: '2026-12-04T10:00:00.000Z' }],
    }), 'school')
  assert.equal((await local.getPendingOutboxOperations(db)).length, 1)
})

test("l'accusé met à jour la version de la saisie suivante", async () => {
  const db = createInMemoryLocalDatabase()
  await local.recordAttendanceLocally(db, { ...base, status: 'ABSENT' })
  const updatedAt = '2026-12-04T10:00:00.001Z'
  const [sent] = await local.getPendingOutboxOperations(db)

  await local.pushPendingAttendances(db, async () => {
    await local.recordAttendanceLocally(db, { ...base, status: 'PRESENT' })
    return Response.json({
      results: [{ operationId: sent!.operationId, rejectedReason: null, updatedAt }],
    })
  }, 'school')

  const [pending] = await local.getPendingOutboxOperations(db)
  assert.equal(pending!.payload.status, 'PRESENT')
  assert.equal(pending!.payload.baseUpdatedAt, updatedAt)
})

test("un conflit conserve la version serveur pour la prochaine saisie", async () => {
  const db = createInMemoryLocalDatabase()
  await local.recordAttendanceLocally(db, { ...base, status: 'ABSENT' })
  const [sent] = await local.getPendingOutboxOperations(db)
  const currentUpdatedAt = '2026-12-04T10:00:00.001Z'

  await local.pushPendingAttendances(db, async () =>
    Response.json({
      results: [{
        operationId: sent!.operationId,
        rejectedReason: 'Le pointage a changé depuis la dernière synchronisation',
        currentUpdatedAt,
      }],
    }), 'school')

  await local.recordAttendanceLocally(db, { ...base, status: 'PRESENT' })
  const [retry] = await local.getPendingOutboxOperations(db)
  assert.equal(retry!.payload.baseUpdatedAt, currentUpdatedAt)
})

test('les envois concurrents attendent la version du premier accusé', async () => {
  const db = createInMemoryLocalDatabase()
  await local.recordAttendanceLocally(db, { ...base, status: 'ABSENT' })
  const firstUpdatedAt = '2026-12-04T10:00:00.001Z'
  let markFirstRequestStarted: () => void = () => {}
  let finishFirstRequest: () => void = () => {}
  const firstRequestStarted = new Promise<void>((resolve) => {
    markFirstRequestStarted = resolve
  })

  const firstPush = local.pushPendingAttendances(db, async (_path, init) => {
    const body = JSON.parse(String(init?.body)) as {
      operations: { operationId: string }[]
    }
    await local.recordAttendanceLocally(db, { ...base, status: 'PRESENT' })
    await new Promise<void>((resolve) => {
      finishFirstRequest = resolve
      markFirstRequestStarted()
    })
    return Response.json({
      results: [{ operationId: body.operations[0]!.operationId, rejectedReason: null, updatedAt: firstUpdatedAt }],
    })
  }, 'school')

  await firstRequestStarted
  const secondPush = local.pushPendingAttendances(db, async (_path, init) => {
    const body = JSON.parse(String(init?.body)) as {
      operations: { operationId: string; payload: { baseUpdatedAt: string | null } }[]
    }
    const operation = body.operations[0]!
    assert.equal(operation.payload.baseUpdatedAt, firstUpdatedAt)
    return Response.json({
      results: [{
        operationId: operation.operationId,
        rejectedReason: null,
        updatedAt: '2026-12-04T10:00:00.002Z',
      }],
    })
  }, 'school')

  finishFirstRequest()
  await Promise.all([firstPush, secondPush])
  assert.equal((await local.getPendingOutboxOperations(db)).length, 0)
})

test('le pull incrémental met à jour sans dupliquer et préserve server_updated_at', async () => {
  const db = createInMemoryLocalDatabase()
  const updatedAt = '2026-12-04T09:00:00.000Z'
  const apiFetch = async () => Response.json({
    schoolId: 'school',
    reset: false,
    changes: [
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
          firstName: 'A',
          lastName: 'B',
          avatarUrl: null,
        },
      },
      {
        entity: 'Attendance',
        id: 'a1',
        op: 'UPSERT',
        data: {
          id: 'a1',
          enrollmentId: 'e1',
          slotId: 's1',
          date: '2026-12-04',
          status: 'PRESENT',
          minutesLate: null,
          note: null,
          updatedAt,
        },
      },
    ],
    nextSeq: 2,
    hasMore: false,
  })
  await local.pullIncrementalSync(db, apiFetch, 'school')
  await local.pullIncrementalSync(db, apiFetch, 'school')
  assert.equal((await db.query({ sql: 'SELECT id FROM enrollment', values: [] })).length, 1)
  await local.recordAttendanceLocally(db, { ...base, status: 'ABSENT' })
  const [operation] = await local.getPendingOutboxOperations(db)
  assert.equal(operation!.payload.baseUpdatedAt, updatedAt)
})
