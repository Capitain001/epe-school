// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types subject-appreciation
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { saveSubjectAppreciation, getSubjectAppreciations, getEnrollmentAppreciationsForReport } from './database'

export type SaveSubjectAppreciationDto = Awaited<ReturnType<typeof saveSubjectAppreciation>>
export type GetSubjectAppreciationsDto = Awaited<ReturnType<typeof getSubjectAppreciations>>
export type GetEnrollmentAppreciationsForReportDto = Awaited<ReturnType<typeof getEnrollmentAppreciationsForReport>>
