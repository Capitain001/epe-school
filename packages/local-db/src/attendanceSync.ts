import type { LocalDatabase, SqlStatement } from './localDatabase.types.ts'
import {
  acknowledgeSyncedAttendanceOperation,
  getPendingOutboxOperations,
  markOutboxOperationRejected,
} from './attendanceOutbox.ts'

/** fetch qui ajoute l'URL de l'API et le jeton Bearer. */
export type ApiFetch = (path: string, init?: RequestInit) => Promise<Response>

type SyncResult = {
  operationId: string
  rejectedReason: string | null
  updatedAt?: string
  currentUpdatedAt?: string
}
const activePushes = new WeakMap<LocalDatabase, Promise<void>>()

export function pushPendingAttendances(db: LocalDatabase, apiFetch: ApiFetch, schoolId: string) {
  const previousPush = activePushes.get(db)
  const currentPush = (previousPush ? previousPush.catch(() => undefined) : Promise.resolve())
    .then(() => pushPendingAttendanceBatch(db, apiFetch, schoolId))
  activePushes.set(db, currentPush)

  return currentPush.finally(() => {
    if (activePushes.get(db) === currentPush) activePushes.delete(db)
  })
}

async function pushPendingAttendanceBatch(db: LocalDatabase, apiFetch: ApiFetch, schoolId: string) {
  const operations = await getPendingOutboxOperations(db)
  if (operations.length === 0) return
  const response = await apiFetch('/api/sync/attendance', {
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
      await markOutboxOperationRejected(
        db,
        operationId,
        rejectedReason,
        currentUpdatedAt ? { payload: operation.payload, currentUpdatedAt } : undefined,
      )
    } else {
      if (!updatedAt || !Number.isFinite(Date.parse(updatedAt))) {
        throw new Error('Réponse de synchronisation invalide')
      }
      await acknowledgeSyncedAttendanceOperation(db, operationId, operation.payload, updatedAt)
    }
  }
}

type Roster = {
  schoolId: string
  date: string
  slots: { id: string; classroomId: string; classroomName: string; subjectName: string; dayOfWeek: number; startTime: string; endTime: string }[]
  enrollments: { id: string; classroomId: string; matricule: string; firstName: string; lastName: string }[]
  attendance: {
    id: string
    enrollmentId: string
    slotId: string
    date: string
    status: string
    minutesLate: number | null
    note: string | null
    updatedAt: string
  }[]
}

export function buildReplaceRosterStatements({ slots, enrollments, attendance }: Roster): SqlStatement[] {
  return [
    { sql: 'DELETE FROM roster_slot', values: [] },
    { sql: 'DELETE FROM roster_enrollment', values: [] },
    ...slots.map((s) => ({
      sql: 'INSERT INTO roster_slot (id, classroom_id, classroom_name, subject_name, day_of_week, start_time, end_time) VALUES (?, ?, ?, ?, ?, ?, ?)',
      values: [s.id, s.classroomId, s.classroomName, s.subjectName, s.dayOfWeek, s.startTime, s.endTime],
    })),
    ...enrollments.map((e) => ({
      sql: 'INSERT INTO roster_enrollment (id, classroom_id, matricule, first_name, last_name) VALUES (?, ?, ?, ?, ?)',
      values: [e.id, e.classroomId, e.matricule, e.firstName, e.lastName],
    })),
    ...attendance.map((a) => ({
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
        a.id,
        a.enrollmentId,
        a.slotId,
        a.date,
        a.status,
        a.minutesLate,
        a.note,
        a.updatedAt,
        `attendance:${a.enrollmentId}:${a.slotId}:${a.date}`,
      ],
    })),
  ]
}

export async function pullTeacherRoster(
  db: LocalDatabase,
  apiFetch: ApiFetch,
  schoolId: string,
  date?: string,
) {
  const path = date ? `/api/sync/roster?date=${encodeURIComponent(date)}` : '/api/sync/roster'
  const response = await apiFetch(path)
  if (!response.ok) throw new Error(`Chargement impossible (${response.status})`)
  const roster = (await response.json()) as Roster
  if (roster.schoolId !== schoolId) throw new Error('École active différente')
  if (date && roster.date !== date) throw new Error('Date différente')
  await db.runInTransaction(buildReplaceRosterStatements(roster))
}
