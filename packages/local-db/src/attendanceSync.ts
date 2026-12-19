import type { LocalDatabase, SqlStatement } from './localDatabase.types.ts'
import { SYNCED_LOCAL_TABLES } from './localMigrations.ts'
import {
  acknowledgeSyncedAttendanceOperation,
  getPendingOutboxOperations,
  markOutboxOperationRejected,
  type AttendanceSyncPayload,
} from './attendanceOutbox.ts'
import {
  acknowledgeSyncedEvaluationOperation,
  acknowledgeSyncedGradeOperation,
  markEvaluationOutboxRejected,
  markGradeOutboxRejected,
} from './gradesOutbox.ts'

/** fetch qui ajoute l'URL de l'API et le jeton Bearer. */
export type ApiFetch = (path: string, init?: RequestInit) => Promise<Response>

type SyncResult = {
  operationId: string
  rejectedReason: string | null
  updatedAt?: string
  currentUpdatedAt?: string
}

export type SyncPullChange =
  | { entity: string; id: string; op: 'UPSERT'; data: Record<string, unknown> }
  | { entity: string; id: string; op: 'REMOVE' }

export type SyncPullResponse = {
  schoolId: string
  reset: boolean
  changes: SyncPullChange[]
  nextSeq: number
  hasMore: boolean
}

const activePushes = new WeakMap<LocalDatabase, Promise<void>>()

export function pushPendingAttendances(db: LocalDatabase, apiFetch: ApiFetch, schoolId: string) {
  const previousPush = activePushes.get(db)
  const currentPush = (previousPush ? previousPush.catch(() => undefined) : Promise.resolve())
    .then(() => pushPendingBatch(db, apiFetch, schoolId))
  activePushes.set(db, currentPush)

  return currentPush.finally(() => {
    if (activePushes.get(db) === currentPush) activePushes.delete(db)
  })
}

async function pushPendingBatch(db: LocalDatabase, apiFetch: ApiFetch, schoolId: string) {
  const operations = await getPendingOutboxOperations(db)
  if (operations.length === 0) return
  const response = await apiFetch('/api/sync/push', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-local-school-id': schoolId },
    body: JSON.stringify({ operations }),
  })
  if (!response.ok) throw new Error(`Synchro impossible (${response.status})`)

  const { results } = (await response.json()) as { results: SyncResult[] }
  for (const { operationId, rejectedReason, updatedAt, currentUpdatedAt } of results) {
    const operation = operations.find((candidate) => candidate.operationId === operationId)
    if (!operation) throw new Error('Réponse de synchronisation invalide')

    if (rejectedReason) {
      if (currentUpdatedAt && !Number.isFinite(Date.parse(currentUpdatedAt))) {
        throw new Error('Réponse de synchronisation invalide')
      }
      if (operation.type === 'EVALUATION') {
        const evalId = String(operation.payload.id)
        await markEvaluationOutboxRejected(
          db,
          operationId,
          rejectedReason,
          currentUpdatedAt ? { evaluationId: evalId, currentUpdatedAt } : undefined,
        )
      } else if (operation.type === 'GRADE') {
        const evaluationId = String(operation.payload.evaluationId)
        const enrollmentId = String(operation.payload.enrollmentId)
        await markGradeOutboxRejected(
          db,
          operationId,
          rejectedReason,
          currentUpdatedAt ? { evaluationId, enrollmentId, currentUpdatedAt } : undefined,
        )
      } else {
        await markOutboxOperationRejected(
          db,
          operationId,
          rejectedReason,
          currentUpdatedAt
            ? { payload: operation.payload as AttendanceSyncPayload, currentUpdatedAt }
            : undefined,
        )
      }
    } else {
      if (!updatedAt || !Number.isFinite(Date.parse(updatedAt))) {
        throw new Error('Réponse de synchronisation invalide')
      }
      if (operation.type === 'EVALUATION') {
        await acknowledgeSyncedEvaluationOperation(db, operationId, String(operation.payload.id), updatedAt)
      } else if (operation.type === 'GRADE') {
        await acknowledgeSyncedGradeOperation(
          db,
          operationId,
          String(operation.payload.evaluationId),
          String(operation.payload.enrollmentId),
          updatedAt,
        )
      } else {
        await acknowledgeSyncedAttendanceOperation(
          db,
          operationId,
          operation.payload as AttendanceSyncPayload,
          updatedAt,
        )
      }
    }
  }
}

const ENTITY_TABLE: Record<string, string> = {
  AcademicYear: 'academic_year',
  Term: 'term',
  Classroom: 'classroom',
  Subject: 'subject',
  ClassSubject: 'class_subject',
  ClassCouncil: 'class_council',
  TimePeriod: 'time_period',
  TimetableSlot: 'timetable_slot',
  Enrollment: 'enrollment',
  Evaluation: 'evaluation',
  Grade: 'grade',
  Attendance: 'attendance',
}

function buildChangeStatement(change: SyncPullChange): SqlStatement | null {
  const table = ENTITY_TABLE[change.entity]
  if (!table) return null

  if (change.op === 'REMOVE') {
    if (change.entity === 'Attendance') {
      return {
        sql: `DELETE FROM attendance WHERE id = ? AND NOT EXISTS (
                SELECT 1 FROM outbox WHERE entity_key = 'attendance:' || enrollment_id || ':' || slot_id || ':' || date
              )`,
        values: [change.id],
      }
    }
    return { sql: `DELETE FROM ${table} WHERE id = ?`, values: [change.id] }
  }

  const d = change.data
  switch (change.entity) {
    case 'AcademicYear':
      return {
        sql: `INSERT OR REPLACE INTO academic_year (id, name, start_date, end_date, is_current)
              VALUES (?, ?, ?, ?, ?)`,
        values: [String(d.id), String(d.name), String(d.startDate), String(d.endDate), d.isCurrent ? 1 : 0],
      }
    case 'Term':
      return {
        sql: `INSERT OR REPLACE INTO term (id, academic_year_id, name, start_date, end_date)
              VALUES (?, ?, ?, ?, ?)`,
        values: [String(d.id), String(d.academicYearId), String(d.name), String(d.startDate), String(d.endDate)],
      }
    case 'Classroom':
      return {
        sql: `INSERT OR REPLACE INTO classroom (id, academic_year_id, name) VALUES (?, ?, ?)`,
        values: [String(d.id), String(d.academicYearId), String(d.name)],
      }
    case 'Subject':
      return {
        sql: `INSERT OR REPLACE INTO subject (id, name, code) VALUES (?, ?, ?)`,
        values: [String(d.id), String(d.name), d.code == null ? null : String(d.code)],
      }
    case 'ClassSubject':
      return {
        sql: `INSERT OR REPLACE INTO class_subject (id, classroom_id, subject_id, teacher_id, coefficient)
              VALUES (?, ?, ?, ?, ?)`,
        values: [
          String(d.id),
          String(d.classroomId),
          String(d.subjectId),
          d.teacherId == null ? null : String(d.teacherId),
          Number(d.coefficient ?? 1),
        ],
      }
    case 'ClassCouncil':
      return {
        sql: `INSERT OR REPLACE INTO class_council (id, classroom_id, term_id, is_closed)
              VALUES (?, ?, ?, ?)`,
        values: [String(d.id), String(d.classroomId), String(d.termId), d.isClosed ? 1 : 0],
      }
    case 'TimePeriod':
      return {
        sql: `INSERT OR REPLACE INTO time_period (id, label, sort_order, start_time, end_time, is_break)
              VALUES (?, ?, ?, ?, ?, ?)`,
        values: [
          String(d.id),
          String(d.label),
          Number(d.order),
          String(d.startTime),
          String(d.endTime),
          d.isBreak ? 1 : 0,
        ],
      }
    case 'TimetableSlot':
      return {
        sql: `INSERT OR REPLACE INTO timetable_slot (id, classroom_id, subject_id, teacher_id, period_id, day_of_week)
              VALUES (?, ?, ?, ?, ?, ?)`,
        values: [
          String(d.id),
          String(d.classroomId),
          String(d.subjectId),
          String(d.teacherId),
          String(d.periodId),
          Number(d.dayOfWeek),
        ],
      }
    case 'Enrollment':
      return {
        sql: `INSERT OR REPLACE INTO enrollment (id, classroom_id, student_id, status, matricule, first_name, last_name, avatar_url)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        values: [
          String(d.id),
          String(d.classroomId),
          String(d.studentId),
          String(d.status),
          String(d.matricule),
          String(d.firstName),
          String(d.lastName),
          d.avatarUrl == null ? null : String(d.avatarUrl),
        ],
      }
    case 'Evaluation': {
      const evalId = String(d.id)
      return {
        sql: `INSERT INTO evaluation (id, classroom_id, subject_id, term_id, type, title, coefficient, max_score, held_at, is_locked, server_updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT (id)
              DO UPDATE SET title = excluded.title, coefficient = excluded.coefficient,
                max_score = excluded.max_score, held_at = excluded.held_at,
                is_locked = excluded.is_locked, server_updated_at = excluded.server_updated_at
              WHERE NOT EXISTS (SELECT 1 FROM outbox WHERE entity_key = ?)`,
        values: [
          evalId,
          String(d.classroomId),
          String(d.subjectId),
          String(d.termId),
          String(d.type),
          d.title == null ? null : String(d.title),
          Number(d.coefficient ?? 1),
          Number(d.maxScore ?? 20),
          d.heldAt == null ? null : String(d.heldAt),
          d.isLocked ? 1 : 0,
          d.updatedAt == null ? null : String(d.updatedAt),
          `evaluation:${evalId}`,
        ],
      }
    }
    case 'Grade': {
      const evaluationId = String(d.evaluationId)
      const enrollmentId = String(d.enrollmentId)
      return {
        sql: `INSERT INTO grade (id, evaluation_id, enrollment_id, score, status, remark, server_updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT (evaluation_id, enrollment_id)
              DO UPDATE SET score = excluded.score, status = excluded.status,
                remark = excluded.remark, server_updated_at = excluded.server_updated_at
              WHERE NOT EXISTS (SELECT 1 FROM outbox WHERE entity_key = ?)`,
        values: [
          String(d.id),
          evaluationId,
          enrollmentId,
          d.score == null ? null : Number(d.score),
          String(d.status),
          d.remark == null ? null : String(d.remark),
          d.updatedAt == null ? null : String(d.updatedAt),
          `grade:${evaluationId}:${enrollmentId}`,
        ],
      }
    }
    case 'Attendance': {
      const enrollmentId = String(d.enrollmentId)
      const slotId = String(d.slotId)
      const date = String(d.date)
      return {
        sql: `INSERT INTO attendance
                (id, enrollment_id, slot_id, date, status, minutes_late, note, server_updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT (enrollment_id, slot_id, date)
              DO UPDATE SET status = excluded.status, minutes_late = excluded.minutes_late,
                note = excluded.note, server_updated_at = excluded.server_updated_at
              WHERE NOT EXISTS (
                SELECT 1 FROM outbox WHERE entity_key = ?
              )`,
        values: [
          String(d.id),
          enrollmentId,
          slotId,
          date,
          String(d.status),
          d.minutesLate == null ? null : Number(d.minutesLate),
          d.note == null ? null : String(d.note),
          String(d.updatedAt),
          `attendance:${enrollmentId}:${slotId}:${date}`,
        ],
      }
    }
    default:
      return null
  }
}

export async function getLocalSyncCursor(db: LocalDatabase): Promise<number> {
  const [row] = await db.query<{ value: string }>({
    sql: `SELECT value FROM sync_state WHERE key = 'cursor'`,
    values: [],
  })
  const parsed = row ? Number(row.value) : 0
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : 0
}

/** Construit les requêtes SQL d'une page de pull + mise à jour du curseur dans la même tx (D6). */
export function buildApplyPullPageStatements(changes: readonly SyncPullChange[], nextSeq: number): SqlStatement[] {
  const statements: SqlStatement[] = []
  for (const change of changes) {
    const stmt = buildChangeStatement(change)
    if (stmt) statements.push(stmt)
  }
  statements.push({
    sql: `INSERT OR REPLACE INTO sync_state (key, value) VALUES ('cursor', ?)`,
    values: [String(nextSeq)],
  })
  return statements
}

/** Vide toutes les tables synchronisées SANS toucher à `outbox` et remet le curseur à 0 (D6 RESET). */
export function buildResetSyncedTablesStatements(): SqlStatement[] {
  return [
    ...SYNCED_LOCAL_TABLES.map((table) => ({ sql: `DELETE FROM ${table}`, values: [] })),
    { sql: `INSERT OR REPLACE INTO sync_state (key, value) VALUES ('cursor', '0')`, values: [] },
  ]
}

/**
 * Pull incrémental paginé (`GET /api/sync/pull?since=<seq>&limit=<n>`).
 * Boucle tant que `hasMore` ; gère `reset: true` en vidant les tables synchronisées hors outbox.
 */
export async function pullIncrementalSync(
  db: LocalDatabase,
  apiFetch: ApiFetch,
  schoolId: string,
  limit = 500,
) {
  let cursor = await getLocalSyncCursor(db)
  let didReset = false

  for (;;) {
    const response = await apiFetch(
      `/api/sync/pull?since=${encodeURIComponent(String(cursor))}&limit=${encodeURIComponent(String(limit))}`,
      { headers: { 'x-local-school-id': schoolId } },
    )
    if (!response.ok) throw new Error(`Chargement impossible (${response.status})`)
    const page = (await response.json()) as SyncPullResponse
    if (page.schoolId !== schoolId) throw new Error('École active différente')

    if (page.reset) {
      if (didReset) throw new Error('Boucle RESET détectée lors de la synchronisation')
      didReset = true
      await db.runInTransaction(buildResetSyncedTablesStatements())
      cursor = 0
      continue
    }

    await db.runInTransaction(buildApplyPullPageStatements(page.changes, page.nextSeq))
    cursor = page.nextSeq
    if (!page.hasMore) break
  }
}
