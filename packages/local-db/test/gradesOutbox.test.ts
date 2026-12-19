import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import * as local from '../src/index.ts'

function createDb(): local.LocalDatabase {
  const db = new DatabaseSync(':memory:')
  for (const m of local.LOCAL_MIGRATIONS) for (const sql of m.statements) db.exec(sql)
  return {
    async query<TRow>({ sql, values }: local.SqlStatement) {
      return db.prepare(sql).all(...values) as TRow[]
    },
    async runInTransaction(statements) {
      db.exec('BEGIN')
      try {
        for (const { sql, values } of statements) db.prepare(sql).run(...values)
        db.exec('COMMIT')
      } catch (err) {
        db.exec('ROLLBACK')
        throw err
      }
    },
  }
}

const seedChanges: local.SyncPullChange[] = [
  { entity: 'AcademicYear', id: 'y1', op: 'UPSERT', data: { id: 'y1', name: '2026-2027', startDate: '2026-09-01', endDate: '2027-07-01', isCurrent: true } },
  { entity: 'Term', id: 't1', op: 'UPSERT', data: { id: 't1', academicYearId: 'y1', name: 'Trimestre 1', startDate: '2026-09-01', endDate: '2026-12-20' } },
  { entity: 'Classroom', id: 'c1', op: 'UPSERT', data: { id: 'c1', academicYearId: 'y1', name: '6e A' } },
  { entity: 'Subject', id: 'sub1', op: 'UPSERT', data: { id: 'sub1', name: 'Maths', code: 'MATH' } },
  { entity: 'ClassSubject', id: 'cs1', op: 'UPSERT', data: { id: 'cs1', classroomId: 'c1', subjectId: 'sub1', teacherId: 'teach1', coefficient: 2 } },
  {
    entity: 'Enrollment',
    id: 'e1',
    op: 'UPSERT',
    data: { id: 'e1', classroomId: 'c1', studentId: 'st1', status: 'ACTIVE', matricule: 'M001', firstName: 'Kofi', lastName: 'Mensah', avatarUrl: null },
  },
]

test('T1b — UUID v7 valide + création évaluation hors ligne puis note liée par dependsOn (D8b, D8c)', async () => {
  const db = createDb()
  await db.runInTransaction(local.buildApplyPullPageStatements(seedChanges, 6))

  const evalRes = await local.saveEvaluationLocally(db, {
    classroomId: 'c1',
    subjectId: 'sub1',
    termId: 't1',
    type: 'DEVOIR',
    title: 'Devoir hors ligne',
    coefficient: 2,
    maxScore: 20,
    heldAt: '2026-10-15T12:00:00.000Z',
  })
  // Format UUID v7 (version nibble = 7)
  assert.match(evalRes.id, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)

  const gradeRes = await local.recordGradeLocally(db, {
    evaluationId: evalRes.id,
    enrollmentId: 'e1',
    status: 'GRADED',
    score: 16.5,
    remark: 'Très bien',
  })
  assert.equal(gradeRes.dependsOn, evalRes.operationId)

  // L'ordre de la file sortante garantit EVALUATION avant GRADE
  const pending = await local.getPendingOutboxOperations(db)
  assert.equal(pending.length, 2)
  assert.equal(pending[0]!.type, 'EVALUATION')
  assert.equal(pending[1]!.type, 'GRADE')
  assert.equal(pending[1]!.dependsOn, pending[0]!.operationId)

  // Synchro : les deux sont acceptées et retirées de l'outbox
  await local.pushPendingAttendances(
    db,
    async (_path, init) => {
      const ops = JSON.parse(String(init!.body)).operations as { operationId: string }[]
      return Response.json({
        results: ops.map((o) => ({
          operationId: o.operationId,
          rejectedReason: null,
          updatedAt: '2026-10-15T12:05:00.000Z',
        })),
      })
    },
    'school',
  )
  assert.equal(await local.countPendingOutboxOperations(db), 0)
  const [gradeRow] = await local.getLocalGradeRows(db, evalRes.id)
  assert.equal(gradeRow!.score, 16.5)
  assert.equal(gradeRow!.pending, 0)
})

test('T1b — conflit optimiste sur une note (D9) : reste visible et permet de reprendre la valeur serveur', async () => {
  const db = createDb()
  await db.runInTransaction(local.buildApplyPullPageStatements(seedChanges, 6))
  const { id: evalId } = await local.saveEvaluationLocally(db, {
    classroomId: 'c1',
    subjectId: 'sub1',
    termId: 't1',
    type: 'INTERROGATION',
    coefficient: 1,
    maxScore: 20,
  })
  await local.recordGradeLocally(db, {
    evaluationId: evalId,
    enrollmentId: 'e1',
    status: 'GRADED',
    score: 12,
  })

  await local.pushPendingAttendances(
    db,
    async (_path, init) => {
      const ops = JSON.parse(String(init!.body)).operations as { operationId: string; type: string }[]
      return Response.json({
        results: ops.map((o) =>
          o.type === 'EVALUATION'
            ? { operationId: o.operationId, rejectedReason: null, updatedAt: '2026-10-15T12:00:00.000Z' }
            : {
                operationId: o.operationId,
                rejectedReason: 'La note a changé depuis la dernière synchronisation.',
                currentUpdatedAt: '2026-10-15T12:02:00.000Z',
              },
        ),
      })
    },
    'school',
  )

  const [conflictRow] = await local.getLocalGradeRows(db, evalId)
  assert.match(conflictRow!.rejectedReason ?? '', /changé/)
  assert.equal(conflictRow!.pending, 0)

  await local.dismissRejectedGradeOutbox(db, evalId, 'e1')
  const [cleared] = await local.getLocalGradeRows(db, evalId)
  assert.equal(cleared!.rejectedReason, null)
})
