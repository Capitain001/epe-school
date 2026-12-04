/** 1 = lundi … 7 = dimanche, comme TimetableSlot.dayOfWeek. */
export function getIsoDayOfWeek(date: string) {
  return new Date(`${date}T00:00:00.000Z`).getUTCDay() || 7
}

export function getTodayInTimezone(timezone: string, now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(now)
}

type AttendanceContext = {
  date: string
  today: string
  slot: { classroomId: string; dayOfWeek: number; teacherUserId: string | null }
  enrollment: { classroomId: string; enrolledAt: Date; leftAt: Date | null }
  userId: string
  isOwnershipScoped: boolean
}

/** Retourne le motif de refus, ou null. */
export function getAttendanceRejectionReason(c: AttendanceContext) {
  if (c.isOwnershipScoped && c.slot.teacherUserId !== c.userId) return 'Créneau non autorisé'
  if (c.date > c.today) return 'Date dans le futur'
  if (getIsoDayOfWeek(c.date) !== c.slot.dayOfWeek) return 'Date hors du jour du créneau'
  if (c.enrollment.classroomId !== c.slot.classroomId) return "Élève hors de la classe du créneau"
  const enrolledOn = c.enrollment.enrolledAt.toISOString().slice(0, 10)
  const leftOn = c.enrollment.leftAt?.toISOString().slice(0, 10)
  if (c.date < enrolledOn || (leftOn && c.date > leftOn)) return 'Élève non inscrit à cette date'
  return null
}
