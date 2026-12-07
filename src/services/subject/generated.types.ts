// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types subject
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createSubject, updateSubject, deleteSubject, getSubjects, getSubject } from './database'

export type CreateSubjectDto = Awaited<ReturnType<typeof createSubject>>
export type UpdateSubjectDto = Awaited<ReturnType<typeof updateSubject>>
export type DeleteSubjectDto = Awaited<ReturnType<typeof deleteSubject>>
export type GetSubjectsDto = Awaited<ReturnType<typeof getSubjects>>
export type GetSubjectDto = Awaited<ReturnType<typeof getSubject>>
