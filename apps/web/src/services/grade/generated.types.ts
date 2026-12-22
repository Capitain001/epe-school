// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types grade
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { saveGrade, getGradesByEvaluation, getEnrollmentGradesForReport, getClassroomGradesForReport } from './database'

export type SaveGradeDto = Awaited<ReturnType<typeof saveGrade>>
export type GetGradesByEvaluationDto = Awaited<ReturnType<typeof getGradesByEvaluation>>
export type GetEnrollmentGradesForReportDto = Awaited<ReturnType<typeof getEnrollmentGradesForReport>>
export type GetClassroomGradesForReportDto = Awaited<ReturnType<typeof getClassroomGradesForReport>>
