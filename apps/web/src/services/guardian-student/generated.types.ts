// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types guardian-student
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createGuardianStudentRecord, createGuardianStudent, updateGuardianStudent, deleteGuardianStudent, getGuardianStudents, getGuardianUserIdsForSchool } from './database'

export type CreateGuardianStudentRecordDto = Awaited<ReturnType<typeof createGuardianStudentRecord>>
export type CreateGuardianStudentDto = Awaited<ReturnType<typeof createGuardianStudent>>
export type UpdateGuardianStudentDto = Awaited<ReturnType<typeof updateGuardianStudent>>
export type DeleteGuardianStudentDto = Awaited<ReturnType<typeof deleteGuardianStudent>>
export type GetGuardianStudentsDto = Awaited<ReturnType<typeof getGuardianStudents>>
export type GetGuardianUserIdsForSchoolDto = Awaited<ReturnType<typeof getGuardianUserIdsForSchool>>
