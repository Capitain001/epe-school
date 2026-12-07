// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types class-subject
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createClassSubject, updateClassSubject, deleteClassSubject, getClassSubjects, getClassSubject } from './database'

export type CreateClassSubjectDto = Awaited<ReturnType<typeof createClassSubject>>
export type UpdateClassSubjectDto = Awaited<ReturnType<typeof updateClassSubject>>
export type DeleteClassSubjectDto = Awaited<ReturnType<typeof deleteClassSubject>>
export type GetClassSubjectsDto = Awaited<ReturnType<typeof getClassSubjects>>
export type GetClassSubjectDto = Awaited<ReturnType<typeof getClassSubject>>
