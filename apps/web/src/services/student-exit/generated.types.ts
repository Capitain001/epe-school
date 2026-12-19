// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types student-exit
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createStudentExitRecord, getStudentExits } from './database'

export type CreateStudentExitRecordDto = Awaited<ReturnType<typeof createStudentExitRecord>>
export type GetStudentExitsDto = Awaited<ReturnType<typeof getStudentExits>>
