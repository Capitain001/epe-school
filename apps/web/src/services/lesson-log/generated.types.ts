// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types lesson-log
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createLessonLog, updateLessonLog, deleteLessonLog, getLessonLogs } from './database'

export type CreateLessonLogDto = Awaited<ReturnType<typeof createLessonLog>>
export type UpdateLessonLogDto = Awaited<ReturnType<typeof updateLessonLog>>
export type DeleteLessonLogDto = Awaited<ReturnType<typeof deleteLessonLog>>
export type GetLessonLogsDto = Awaited<ReturnType<typeof getLessonLogs>>
