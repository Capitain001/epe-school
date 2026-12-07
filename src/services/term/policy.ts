type Period = { startDate: Date; endDate: Date }

export function isTermPeriodValid(startDate: Date, endDate: Date) {
  return endDate.getTime() > startDate.getTime()
}

/** Une période (trimestre / semestre) doit tenir dans l'année scolaire qui la contient. */
export function isTermWithinAcademicYear(term: Period, academicYear: Period) {
  return (
    term.startDate.getTime() >= academicYear.startDate.getTime() &&
    term.endDate.getTime() <= academicYear.endDate.getTime()
  )
}
