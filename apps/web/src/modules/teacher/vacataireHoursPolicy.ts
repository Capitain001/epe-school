// Calcul pur des heures vacataires par mois (Lot 4.3 — testable sans DB).

export interface VacataireTeacherInput {
  id: string
  name: string
  employmentType: 'PERMANENT' | 'CONTRACT' | 'VACATAIRE' | null
}

export interface VacataireSlotInput {
  id: string
  teacherId: string
  dayOfWeek: number // 1 = lundi … 7 = dimanche
  startTime: string // "HH:MM"
  endTime: string // "HH:MM"
}

export interface VacataireExceptionInput {
  slotId: string
  date: string // "YYYY-MM-DD"
  kind: 'CANCELED' | 'SUBSTITUTED' | 'MOVED'
  substituteTeacherId: string | null
  movedStartTime?: string | null
  movedEndTime?: string | null
}

export interface VacataireLessonLogInput {
  slotId: string
  date: string // "YYYY-MM-DD"
}

export interface TeacherMonthlyHours {
  teacherId: string
  teacherName: string
  employmentType: 'PERMANENT' | 'CONTRACT' | 'VACATAIRE' | null
  confirmedMinutes: number
  confirmedHours: number
  confirmedSessions: number
  unconfirmedMinutes: number
  unconfirmedHours: number
  unconfirmedSessions: number
  canceledSessions: number
  substitutedInSessions: number
}

export function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':')
  const h = Number(hStr)
  const m = Number(mStr)
  if (!Number.isInteger(h) || !Number.isInteger(m)) return 0
  return h * 60 + m
}

export function durationMinutes(startTime: string, endTime: string): number {
  const diff = parseTimeToMinutes(endTime) - parseTimeToMinutes(startTime)
  return diff > 0 ? diff : 0
}

/** Retourne toutes les dates `YYYY-MM-DD` d'un mois `YYYY-MM` pour un jour ISO (1=lun … 7=dim). */
export function listDatesInMonthForDayOfWeek(month: string, dayOfWeek: number): string[] {
  const [yStr, mStr] = month.split('-')
  const year = Number(yStr)
  const monthNum = Number(mStr)
  if (!Number.isInteger(year) || !Number.isInteger(monthNum) || monthNum < 1 || monthNum > 12) {
    return []
  }

  const dates: string[] = []
  const cursor = new Date(Date.UTC(year, monthNum - 1, 1))
  while (cursor.getUTCMonth() === monthNum - 1) {
    const jsDay = cursor.getUTCDay() // 0=dim..6=sam
    const isoDay = jsDay === 0 ? 7 : jsDay
    if (isoDay === dayOfWeek) {
      dates.push(cursor.toISOString().slice(0, 10))
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return dates
}

function roundHours(minutes: number): number {
  return Math.round((minutes / 60) * 100) / 100
}

/**
 * Calcule les heures mensuelles par enseignant :
 * - Base : occurrences mensuelles des `TimetableSlot` (durée `endTime - startTime`).
 * - `CANCELED` : soustrait au titulaire.
 * - `SUBSTITUTED` : retiré au titulaire, crédité à `substituteTeacherId`.
 * - `MOVED` : utilise la durée de la période déplacée si renseignée.
 * - `LessonLog` présent sur `(slotId, date)` ⇒ confirmé ; absent ⇒ « à confirmer » (séparé).
 */
export function computeVacataireHours(input: {
  month: string
  teachers: readonly VacataireTeacherInput[]
  slots: readonly VacataireSlotInput[]
  exceptions: readonly VacataireExceptionInput[]
  lessonLogs: readonly VacataireLessonLogInput[]
}): TeacherMonthlyHours[] {
  const byTeacher = new Map<string, TeacherMonthlyHours>()
  for (const t of input.teachers) {
    byTeacher.set(t.id, {
      teacherId: t.id,
      teacherName: t.name,
      employmentType: t.employmentType,
      confirmedMinutes: 0,
      confirmedHours: 0,
      confirmedSessions: 0,
      unconfirmedMinutes: 0,
      unconfirmedHours: 0,
      unconfirmedSessions: 0,
      canceledSessions: 0,
      substitutedInSessions: 0,
    })
  }

  const exceptionByKey = new Map<string, VacataireExceptionInput>()
  for (const ex of input.exceptions) {
    exceptionByKey.set(`${ex.slotId}::${ex.date}`, ex)
  }

  const loggedKeys = new Set<string>()
  for (const log of input.lessonLogs) {
    loggedKeys.add(`${log.slotId}::${log.date}`)
  }

  const datesByDow = new Map<number, string[]>()
  for (let dow = 1; dow <= 7; dow++) {
    datesByDow.set(dow, listDatesInMonthForDayOfWeek(input.month, dow))
  }

  for (const slot of input.slots) {
    const baseDuration = durationMinutes(slot.startTime, slot.endTime)
    if (baseDuration <= 0) continue

    const dates = datesByDow.get(slot.dayOfWeek) ?? []
    for (const date of dates) {
      const key = `${slot.id}::${date}`
      const ex = exceptionByKey.get(key)

      if (ex?.kind === 'CANCELED') {
        const titular = byTeacher.get(slot.teacherId)
        if (titular) titular.canceledSessions += 1
        continue
      }

      let creditedTeacherId = slot.teacherId
      let mins = baseDuration
      let isSubstitutedIn = false

      if (ex?.kind === 'SUBSTITUTED' && ex.substituteTeacherId) {
        creditedTeacherId = ex.substituteTeacherId
        isSubstitutedIn = true
      } else if (ex?.kind === 'MOVED' && ex.movedStartTime && ex.movedEndTime) {
        const movedMins = durationMinutes(ex.movedStartTime, ex.movedEndTime)
        if (movedMins > 0) mins = movedMins
      }

      const target = byTeacher.get(creditedTeacherId)
      if (!target) continue

      if (isSubstitutedIn) target.substitutedInSessions += 1

      if (loggedKeys.has(key)) {
        target.confirmedMinutes += mins
        target.confirmedSessions += 1
      } else {
        target.unconfirmedMinutes += mins
        target.unconfirmedSessions += 1
      }
    }
  }

  return Array.from(byTeacher.values())
    .map((row) => ({
      ...row,
      confirmedHours: roundHours(row.confirmedMinutes),
      unconfirmedHours: roundHours(row.unconfirmedMinutes),
    }))
    .sort((a, b) => a.teacherName.localeCompare(b.teacherName, 'fr'))
}
