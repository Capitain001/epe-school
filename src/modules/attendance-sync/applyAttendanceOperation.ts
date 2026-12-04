import 'server-only'
import { getTimetableSlotForAttendance } from '@/services/timetable-slot/server'
import { getEnrollmentForAttendance } from '@/services/enrollment/server'
import { createAttendance, getAttendanceByOccurrence, updateAttendanceIfCurrent } from '@/services/attendance/server'
import { logAuditAsync } from '@/services/audit-log/server'
import { getAttendanceRejectionReason } from '@/services/attendance/policy'
import type { RecordAttendanceOutput } from '@/services/attendance/validation'

type Actor = { schoolId: string; userId: string; isOwnershipScoped: boolean; today: string }
const staleOperationReason = 'Le pointage a changé depuis la dernière synchronisation'
const staleOperation = (updatedAt?: Date) => ({
  rejectedReason: staleOperationReason,
  ...(updatedAt ? { currentUpdatedAt: updatedAt.toISOString() } : {}),
})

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
  if (isUnchanged) return { rejectedReason: null, updatedAt: previous.updatedAt.toISOString() }

  if (previous) {
    if (input.baseUpdatedAt !== previous.updatedAt.toISOString()) {
      return staleOperation(previous.updatedAt)
    }

    const saved = await updateAttendanceIfCurrent({
      id: previous.id,
      schoolId,
      expectedUpdatedAt: previous.updatedAt,
      status: input.status,
      minutesLate: input.minutesLate,
      note: input.note,
      recordedById: userId,
    })
    if (!saved) {
      const current = await getAttendanceByOccurrence(schoolId, input.enrollmentId, input.slotId, date)
      return staleOperation(current?.updatedAt)
    }

    logAuditAsync({
      userId,
      schoolId,
      action: 'UPDATE',
      resource: 'ATTENDANCE',
      resourceId: saved.id,
      details: {
        before: { status: previous.status, minutesLate: previous.minutesLate, note: previous.note },
        after: { status: input.status, minutesLate: input.minutesLate, note: input.note },
      },
    })
    return { rejectedReason: null, updatedAt: saved.updatedAt.toISOString() }
  }

  if (input.baseUpdatedAt !== null) return { rejectedReason: staleOperationReason }
  const saved = await createAttendance({
    enrollmentId: input.enrollmentId,
    slotId: input.slotId,
    date,
    schoolId,
    status: input.status,
    minutesLate: input.minutesLate,
    note: input.note,
    recordedById: userId,
  })
  if (!saved) {
    const current = await getAttendanceByOccurrence(schoolId, input.enrollmentId, input.slotId, date)
    if (
      current?.status === input.status &&
      current.minutesLate === input.minutesLate &&
      current.note === input.note
    ) {
      return { rejectedReason: null, updatedAt: current.updatedAt.toISOString() }
    }
    return staleOperation(current?.updatedAt)
  }

  return { rejectedReason: null, updatedAt: saved.updatedAt.toISOString() }
}
