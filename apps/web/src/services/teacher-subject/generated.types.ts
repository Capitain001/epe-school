// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types teacher-subject
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createTeacherSubject, deleteTeacherSubject, getTeacherSubjects } from './database'

export type CreateTeacherSubjectDto = Awaited<ReturnType<typeof createTeacherSubject>>
export type DeleteTeacherSubjectDto = Awaited<ReturnType<typeof deleteTeacherSubject>>
export type GetTeacherSubjectsDto = Awaited<ReturnType<typeof getTeacherSubjects>>
