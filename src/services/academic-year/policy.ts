export function isAcademicYearPeriodValid(startDate: Date, endDate: Date) {
  return endDate.getTime() > startDate.getTime()
}

export function getAcademicYearName(startDate: Date, endDate: Date, suffix?: string) {
  const baseName = `${startDate.getUTCFullYear()}-${endDate.getUTCFullYear()}`
  const normalizedSuffix = suffix?.trim()
  return normalizedSuffix ? `${baseName} ${normalizedSuffix}` : baseName
}

export function areTermsWithinAcademicYear(
  terms: { startDate: Date; endDate: Date }[],
  academicYear: { startDate: Date; endDate: Date },
) {
  return terms.every(
    (term) =>
      term.startDate.getTime() >= academicYear.startDate.getTime() &&
      term.endDate.getTime() <= academicYear.endDate.getTime(),
  )
}
