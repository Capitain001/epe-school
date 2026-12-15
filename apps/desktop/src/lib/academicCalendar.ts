// Calendrier d'une année scolaire : dates proposées, découpage en périodes. Fonctions pures.

export type PeriodKind = 'TRIMESTER' | 'SEMESTER'

const DAY = 86_400_000
const toIsoDate = (date: Date) => date.toISOString().slice(0, 10)
const fromIso = (iso: string) => new Date(`${iso}T00:00:00.000Z`)

/**
 * Les dates reçues du serveur sont typées `Date` mais arrivent en texte ISO (JSON) : on accepte les deux
 * et on ne garde que le jour AAAA-MM-JJ.
 */
export const asIsoDate = (value: string | Date): string => (typeof value === 'string' ? value.slice(0, 10) : toIsoDate(value))

/** « 30/06/2027 » */
export function formatIsoDate(value: string | Date): string {
  const [year, month, day] = asIsoDate(value).split('-')
  return `${day}/${month}/${year}`
}

/** Année en cours de route (avant juillet) : celle qui a commencé en septembre dernier ; sinon la prochaine. */
export function suggestAcademicYearDates(today: Date) {
  const startYear = today.getUTCMonth() < 6 ? today.getUTCFullYear() - 1 : today.getUTCFullYear()
  return { startDate: `${startYear}-09-01`, endDate: `${startYear + 1}-06-30` }
}

/** Périodes contiguës de durée égale (à un jour près) : trimestres (3) ou semestres (2). */
export function splitYearIntoPeriods(startInput: string | Date, endInput: string | Date, kind: PeriodKind) {
  const startDate = asIsoDate(startInput)
  const endDate = asIsoDate(endInput)
  const count = kind === 'TRIMESTER' ? 3 : 2
  const label = kind === 'TRIMESTER' ? 'Trimestre' : 'Semestre'
  const start = fromIso(startDate).getTime()
  const days = Math.round((fromIso(endDate).getTime() - start) / DAY) + 1
  if (!(days >= count)) return []

  const periods: { name: string; startDate: string; endDate: string }[] = []
  let cursor = 0
  for (let index = 0; index < count; index++) {
    const length = Math.floor(days / count) + (index < days % count ? 1 : 0)
    periods.push({
      name: `${label} ${index + 1}`,
      startDate: toIsoDate(new Date(start + cursor * DAY)),
      endDate: toIsoDate(new Date(start + (cursor + length - 1) * DAY)),
    })
    cursor += length
  }
  return periods
}
