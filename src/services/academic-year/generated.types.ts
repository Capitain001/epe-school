import { getAcademicYears } from './database'

export type GetAcademicYearsDto = Awaited<ReturnType<typeof getAcademicYears>>
