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
const roster = {
  schoolId: 'school',
  date,
  slots: [{ id: 's1', classroomId: 'c1', classroomName: '6e A', subjectName: 'Maths', dayOfWeek: 1, startTime: '07:30', endTime: '08:25' }],
  enrollments: [{ id: 'e1', classroomId: 'c1', matricule: 'M1', firstName: 'Ama', lastName: 'Démo' }],
  attendance: [],
}

test('la mise à niveau est rejouable et sérialisée en parallèle', async () => {
  const db = createEmptyLocalDatabase()
  await Promise.all([local.upgradeLocalSchema(db), local.upgradeLocalSchema(db)])
  await local.upgradeLocalSchema(db)
  assert.equal(await local.countPendingOutboxOperations(db), 0)
})

test("hors ligne, la saisie reste en file ; au retour du serveur elle part avant le rechargement", async () => {
  const db = createEmptyLocalDatabase()
  await local.upgradeLocalSchema(db)
  await db.runInTransaction(local.buildReplaceRosterStatements(roster))
  await local.recordAttendanceLocally(db, { enrollmentId: 'e1', slotId: 's1', date, status: 'ABSENT' })

  const offline: local.ApiFetch = async () => {
    throw new TypeError('réseau coupé')
  }
  await assert.rejects(local.synchronizeAttendance(db, offline, 'school', date))
  const [row] = await local.getLocalAttendanceRows(db, 's1', date)
  assert.equal(row!.status, 'ABSENT')
  assert.equal(row!.pending, 1)

  const calls: string[] = []
  await local.synchronizeAttendance(db, async (path, init) => {
    calls.push(path)
    if (path === '/api/sync/attendance') {
      const [operation] = JSON.parse(String(init!.body)).operations
      return Response.json({ results: [{ operationId: operation.operationId, rejectedReason: null, updatedAt: `${date}T08:00:00.000Z` }] })
    }
    return Response.json(roster)
  }, 'school', date)
  assert.deepEqual(calls, ['/api/sync/attendance', `/api/sync/roster?date=${date}`])
  assert.equal(await local.countPendingOutboxOperations(db), 0)
})

test('un refus reste visible sur la ligne', async () => {
  const db = createEmptyLocalDatabase()
  await local.upgradeLocalSchema(db)
  await db.runInTransaction(local.buildReplaceRosterStatements(roster))
  await local.recordAttendanceLocally(db, { enrollmentId: 'e1', slotId: 's1', date, status: 'LATE' })
  const [sent] = await local.getPendingOutboxOperations(db)
  await local.markOutboxOperationRejected(db, sent!.operationId, 'Créneau non autorisé')
  const [row] = await local.getLocalAttendanceRows(db, 's1', date)
  assert.equal(row!.pending, 0)
  assert.equal(row!.rejectedReason, 'Créneau non autorisé')
})
