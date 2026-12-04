import * as v from 'valibot'

export const recordAttendanceSchema = v.object({
  enrollmentId: v.pipe(v.string(), v.uuid('ID invalide')),
  slotId: v.pipe(v.string(), v.uuid('ID invalide')),
  date: v.pipe(v.string(), v.isoDate('Date invalide')),
  baseUpdatedAt: v.nullable(v.pipe(v.string(), v.isoTimestamp('Version invalide'))),
  status: v.picklist(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED']),
  minutesLate: v.nullable(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(600))),
  note: v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(500))),
})
export type RecordAttendanceInput = v.InferInput<typeof recordAttendanceSchema>
export type RecordAttendanceOutput = v.InferOutput<typeof recordAttendanceSchema>

export const syncAttendanceBatchSchema = v.object({
  operations: v.pipe(
    v.array(v.object({
      operationId: v.pipe(v.string(), v.uuid()),
      type: v.literal('ATTENDANCE_RECORDED'),
      payload: v.unknown(), // validé opération par opération
    })),
    v.maxLength(50),
  ),
})
