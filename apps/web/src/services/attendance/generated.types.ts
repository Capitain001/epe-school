// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types attendance
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createAttendance, updateAttendanceIfCurrent, markAttendancesJustifiedInTx, getAttendanceByOccurrence, getAttendanceForRosterDate, getAttendanceSummaryForReport } from './database'

export type CreateAttendanceDto = Awaited<ReturnType<typeof createAttendance>>
export type UpdateAttendanceIfCurrentDto = Awaited<ReturnType<typeof updateAttendanceIfCurrent>>
export type MarkAttendancesJustifiedInTxDto = Awaited<ReturnType<typeof markAttendancesJustifiedInTx>>
export type GetAttendanceByOccurrenceDto = Awaited<ReturnType<typeof getAttendanceByOccurrence>>
export type GetAttendanceForRosterDateDto = Awaited<ReturnType<typeof getAttendanceForRosterDate>>
export type GetAttendanceSummaryForReportDto = Awaited<ReturnType<typeof getAttendanceSummaryForReport>>
