// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types student
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createStudentRecord, updateStudentRecord, removeStudent, getStudents, getStudent, findStudentRecord, getLastMatricule, findStudentPerson } from './database'

export type CreateStudentRecordDto = Awaited<ReturnType<typeof createStudentRecord>>
export type UpdateStudentRecordDto = Awaited<ReturnType<typeof updateStudentRecord>>
export type RemoveStudentDto = Awaited<ReturnType<typeof removeStudent>>
export type GetStudentsDto = Awaited<ReturnType<typeof getStudents>>
export type GetStudentDto = Awaited<ReturnType<typeof getStudent>>
export type FindStudentRecordDto = Awaited<ReturnType<typeof findStudentRecord>>
export type GetLastMatriculeDto = Awaited<ReturnType<typeof getLastMatricule>>
export type FindStudentPersonDto = Awaited<ReturnType<typeof findStudentPerson>>
