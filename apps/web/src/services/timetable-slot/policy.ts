// Règles pures de l'emploi du temps (testables sans base de données).

export const TIMETABLE_DAYS = [1, 2, 3, 4, 5, 6] as const // 1 = lundi … 6 = samedi

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/

export function isValidTime(value: string) {
  return TIME_PATTERN.test(value)
}

/** « 07:30 » → 450. */
export function toMinutes(value: string) {
  const match = TIME_PATTERN.exec(value)
  return match ? Number(match[1]) * 60 + Number(match[2]) : Number.NaN
}

export function isValidRange(startTime: string, endTime: string) {
  return toMinutes(endTime) > toMinutes(startTime)
}

export type SlotShape = {
  dayOfWeek: number
  startTime: string
  endTime: string
  classroomId: string
  teacherId: string
  roomId: string | null
}

export type SlotConflict = 'CLASS' | 'TEACHER' | 'ROOM'

/** Deux créneaux se chevauchent s'ils sont le même jour et que l'un commence avant la fin de l'autre. */
export function slotsOverlap(a: Pick<SlotShape, 'dayOfWeek' | 'startTime' | 'endTime'>, b: typeof a) {
  return (
    a.dayOfWeek === b.dayOfWeek &&
    toMinutes(a.startTime) < toMinutes(b.endTime) &&
    toMinutes(b.startTime) < toMinutes(a.endTime)
  )
}

/** Conflits d'un créneau candidat avec les créneaux déjà posés (hors lui-même). */
export function findSlotConflicts(candidate: SlotShape, existing: readonly SlotShape[]) {
  const conflicts = new Set<SlotConflict>()
  for (const slot of existing) {
    if (!slotsOverlap(candidate, slot)) continue
    if (slot.classroomId === candidate.classroomId) conflicts.add('CLASS')
    if (slot.teacherId === candidate.teacherId) conflicts.add('TEACHER')
    if (candidate.roomId && slot.roomId === candidate.roomId) conflicts.add('ROOM')
  }
  return [...conflicts]
}
