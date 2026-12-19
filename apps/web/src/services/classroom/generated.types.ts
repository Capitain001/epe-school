// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types classroom
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createClassroom, updateClassroom, removeClassroom, getClassrooms, getClassroom, isClassroomActive, getClassroomPlacementInfo } from './database'

export type CreateClassroomDto = Awaited<ReturnType<typeof createClassroom>>
export type UpdateClassroomDto = Awaited<ReturnType<typeof updateClassroom>>
export type RemoveClassroomDto = Awaited<ReturnType<typeof removeClassroom>>
export type GetClassroomsDto = Awaited<ReturnType<typeof getClassrooms>>
export type GetClassroomDto = Awaited<ReturnType<typeof getClassroom>>
export type IsClassroomActiveDto = Awaited<ReturnType<typeof isClassroomActive>>
export type GetClassroomPlacementInfoDto = Awaited<ReturnType<typeof getClassroomPlacementInfo>>
