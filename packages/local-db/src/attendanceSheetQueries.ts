import type { LocalDatabase } from './localDatabase.types.ts'
import type { AttendanceStatus } from './attendanceOutbox.ts'

export type LocalRosterSlot = {
  id: string
  classroomName: string
  subjectName: string
  startTime: string
  endTime: string
}

export type LocalAttendanceRow = {
  enrollmentId: string
  matricule: string
  firstName: string
  lastName: string
  status: AttendanceStatus | null
  /** 1 tant que la saisie n'a pas été acceptée par le serveur. */
  pending: number
  rejectedReason: string | null
}

export function getLocalRosterSlots(db: LocalDatabase, dayOfWeek: number) {
  return db.query<LocalRosterSlot>({
    sql: `SELECT s.id,
                 c.name AS classroomName,
                 sub.name AS subjectName,
                 p.start_time AS startTime,
                 p.end_time AS endTime
          FROM timetable_slot s
          JOIN classroom c ON c.id = s.classroom_id
          JOIN subject sub ON sub.id = s.subject_id
          JOIN time_period p ON p.id = s.period_id
          WHERE s.day_of_week = ?
          ORDER BY p.start_time, c.name`,
    values: [dayOfWeek],
  })
}

/** Élèves de la classe du créneau, avec leur pointage local du jour et son état d'envoi. */
export function getLocalAttendanceRows(db: LocalDatabase, slotId: string, date: string) {
  return db.query<LocalAttendanceRow>({
    sql: `SELECT e.id AS enrollmentId, e.matricule, e.first_name AS firstName, e.last_name AS lastName,
                 a.status,
                 CASE WHEN o.operation_id IS NOT NULL AND o.rejected_reason IS NULL THEN 1 ELSE 0 END AS pending,
                 o.rejected_reason AS rejectedReason
          FROM timetable_slot s
          JOIN enrollment e ON e.classroom_id = s.classroom_id AND e.status = 'ACTIVE'
          LEFT JOIN attendance a ON a.enrollment_id = e.id AND a.slot_id = s.id AND a.date = ?
          LEFT JOIN outbox o ON o.entity_key = 'attendance:' || e.id || ':' || s.id || ':' || ?
          WHERE s.id = ?
          ORDER BY e.last_name, e.first_name`,
    values: [date, date, slotId],
  })
}

export async function countPendingOutboxOperations(db: LocalDatabase) {
  const [row] = await db.query<{ total: number }>({
    sql: 'SELECT COUNT(*) AS total FROM outbox WHERE rejected_reason IS NULL',
    values: [],
  })
  return row?.total ?? 0
}
