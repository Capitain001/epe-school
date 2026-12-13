// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types student
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createStudent, updateStudent, removeStudent, getStudents, getStudent, getLastMatricule } from './database'

export type CreateStudentDto = Awaited<ReturnType<typeof createStudent>>
export type UpdateStudentDto = Awaited<ReturnType<typeof updateStudent>>
export type RemoveStudentDto = Awaited<ReturnType<typeof removeStudent>>
export type GetStudentsDto = Awaited<ReturnType<typeof getStudents>>
export type GetStudentDto = Awaited<ReturnType<typeof getStudent>>
export type GetLastMatriculeDto = Awaited<ReturnType<typeof getLastMatricule>>
