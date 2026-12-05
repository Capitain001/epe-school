export function isAcademicYearPeriodValid(startDate: Date, endDate: Date) {
  return endDate.getTime() > startDate.getTime()
}
