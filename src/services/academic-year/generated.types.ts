// Généré par scripts/generate/types/types.ts — ne pas modifier.
import { getAcademicYears } from './database'

export type GetAcademicYearsDto = Awaited<ReturnType<typeof getAcademicYears>>
