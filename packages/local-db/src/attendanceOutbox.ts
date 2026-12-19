import type { LocalDatabase } from './localDatabase.types.ts'

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED'

export type RecordAttendanceInput = {
  enrollmentId: string
  slotId: string
  date: string // YYYY-MM-DD
  status: AttendanceStatus
  minutesLate?: number | null
  note?: string | null
}

export type AttendanceSyncPayload = ReturnType<typeof normalizeAttendanceInput> & {
  baseUpdatedAt: string | null
}

export function buildAttendanceEntityKey(input: Pick<RecordAttendanceInput, 'enrollmentId' | 'slotId' | 'date'>) {
  return `attendance:${input.enrollmentId}:${input.slotId}:${input.date}`
}

export function normalizeAttendanceInput(input: RecordAttendanceInput) {
  return {
    enrollmentId: input.enrollmentId,
    slotId: input.slotId,
    date: input.date,
    status: input.status,
    minutesLate: input.status === 'LATE' ? (input.minutesLate ?? null) : null,
    note: input.note ?? null,
  }
}

/** Écrit le pointage ET sa mise en file dans la même transaction. */
export async function recordAttendanceLocally(db: LocalDatabase, input: RecordAttendanceInput) {
  const data = normalizeAttendanceInput(input)
  const [existing] = await db.query<{ server_updated_at: string | null }>({
    sql: `SELECT server_updated_at FROM attendance
          WHERE enrollment_id = ? AND slot_id = ? AND date = ?`,
    values: [data.enrollmentId, data.slotId, data.date],
  })
  const baseUpdatedAt = existing?.server_updated_at ?? null

  await db.runInTransaction([
    {
      sql: `INSERT INTO attendance (id, enrollment_id, slot_id, date, status, minutes_late, note, server_updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (enrollment_id, slot_id, date)
            DO UPDATE SET status = excluded.status, minutes_late = excluded.minutes_late, note = excluded.note`,
      values: [
        crypto.randomUUID(),
        data.enrollmentId,
        data.slotId,
        data.date,
        data.status,
        data.minutesLate,
        data.note,
        baseUpdatedAt,
      ],
    },
    {
      // Une seule entrée par pointage : la dernière saisie remplace la précédente.
      sql: `INSERT OR REPLACE INTO outbox (entity_key, operation_id, type, payload, base_updated_at, created_at)
            VALUES (?, ?, 'ATTENDANCE', ?, ?, ?)`,
      values: [
        buildAttendanceEntityKey(data),
        crypto.randomUUID(),
        JSON.stringify(data),
        baseUpdatedAt,
        new Date().toISOString(),
      ],
    },
  ])
}

export async function getPendingOutboxOperations(db: LocalDatabase, limit = 50) {
  const rows = await db.query<{
    operation_id: string
    type: string
    payload: string
    base_updated_at: string | null
    depends_on: string | null
  }>({
    sql: `SELECT operation_id, type, payload, base_updated_at, depends_on FROM outbox
          WHERE rejected_reason IS NULL ORDER BY created_at ASC, rowid ASC LIMIT ?`,
    values: [limit],
  })
  return rows.map((row) => ({
    operationId: row.operation_id,
    type: row.type,
    dependsOn: row.depends_on,
    payload: {
      ...(JSON.parse(row.payload) as Record<string, unknown>),
      baseUpdatedAt: row.base_updated_at,
    } as Record<string, unknown> & { baseUpdatedAt: string | null },
  }))
}

export async function acknowledgeSyncedAttendanceOperation(
  db: LocalDatabase,
  operationId: string,
  payload: AttendanceSyncPayload,
  updatedAt: string,
) {
  const entityKey = buildAttendanceEntityKey(payload)
  await db.runInTransaction([
    {
      sql: `UPDATE attendance SET server_updated_at = ?
            WHERE enrollment_id = ? AND slot_id = ? AND date = ?
              AND (server_updated_at IS NULL OR server_updated_at < ?)`,
      values: [updatedAt, payload.enrollmentId, payload.slotId, payload.date, updatedAt],
    },
    { sql: `DELETE FROM outbox WHERE operation_id = ?`, values: [operationId] },
    {
      sql: `UPDATE outbox SET base_updated_at = ?
            WHERE entity_key = ? AND rejected_reason IS NULL AND operation_id != ?
              AND (base_updated_at IS NULL OR base_updated_at < ?)`,
      values: [updatedAt, entityKey, operationId, updatedAt],
    },
  ])
}

/** Par operationId : une saisie faite pendant l'envoi reste en file. */
export async function removeSyncedOutboxOperation(db: LocalDatabase, operationId: string) {
  await db.runInTransaction([{ sql: `DELETE FROM outbox WHERE operation_id = ?`, values: [operationId] }])
}

/** Refus serveur (droit, créneau…) : conservé pour l'afficher, plus renvoyé. */
export async function markOutboxOperationRejected(
  db: LocalDatabase,
  operationId: string,
  reason: string,
  current?: { payload: AttendanceSyncPayload; currentUpdatedAt: string },
) {
  const statements = []
  if (current) {
    statements.push({
      sql: `UPDATE attendance SET server_updated_at = ?
            WHERE enrollment_id = ? AND slot_id = ? AND date = ?
              AND (server_updated_at IS NULL OR server_updated_at < ?)`,
      values: [
        current.currentUpdatedAt,
        current.payload.enrollmentId,
        current.payload.slotId,
        current.payload.date,
        current.currentUpdatedAt,
      ],
    })
  }
  statements.push({
    sql: `UPDATE outbox SET rejected_reason = ? WHERE operation_id = ?`,
    values: [reason, operationId],
  })
  await db.runInTransaction(statements)
}
