import 'server-only'
import { getTimetableSlotForAttendance } from '@/services/timetable-slot/server'
import { getEnrollmentForAttendance } from '@/services/enrollment/server'
import { getAttendanceByOccurrence, upsertAttendance } from '@/services/attendance/server'
import { logAuditAsync } from '@/services/audit-log/server'
import { getAttendanceRejectionReason } from '@/services/attendance/policy'
import type { RecordAttendanceOutput } from '@/services/attendance/validation'

type Actor = { schoolId: string; userId: string; isOwnershipScoped: boolean; today: string }

export async function applyAttendanceOperation(actor: Actor, input: RecordAttendanceOutput) {
  const { schoolId, userId } = actor
  const slot = await getTimetableSlotForAttendance(schoolId, input.slotId)
  const enrollment = await getEnrollmentForAttendance(schoolId, input.enrollmentId)
  if (!slot || !enrollment) return { rejectedReason: 'Référence introuvable dans cette école' }

  const rejectedReason = getAttendanceRejectionReason({
    ...actor,
    date: input.date,
    slot: { ...slot, teacherUserId: slot.teacher.deletedAt ? null : slot.teacher.userId },
    enrollment,
  })
  if (rejectedReason) return { rejectedReason }

  const date = new Date(`${input.date}T00:00:00.000Z`)
  const previous = await getAttendanceByOccurrence(schoolId, input.enrollmentId, input.slotId, date)
  const isUnchanged =
    previous?.status === input.status &&
    previous.minutesLate === input.minutesLate &&
    previous.note === input.note
  if (isUnchanged) return { rejectedReason: null } // renvoi après coupure réseau

  const saved = await upsertAttendance({ ...input, date, schoolId, recordedById: userId })
  if (previous) {
    logAuditAsync({
      userId, schoolId, action: 'UPDATE', resource: 'ATTENDANCE', resourceId: saved.id,
      details: { before: previous, after: input },
    })
  }
  return { rejectedReason: null }
}
