// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types teacher
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { activateTeacher, updateTeacher, removeTeacherRecord, getTeachers, isTeacherActive } from './database'

export type ActivateTeacherDto = Awaited<ReturnType<typeof activateTeacher>>
export type UpdateTeacherDto = Awaited<ReturnType<typeof updateTeacher>>
export type RemoveTeacherRecordDto = Awaited<ReturnType<typeof removeTeacherRecord>>
export type GetTeachersDto = Awaited<ReturnType<typeof getTeachers>>
export type IsTeacherActiveDto = Awaited<ReturnType<typeof isTeacherActive>>
