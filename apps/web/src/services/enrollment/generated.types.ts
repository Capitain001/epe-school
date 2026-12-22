// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types enrollment
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createEnrollment, changeEnrollmentClass, withdrawEnrollment, createEnrollmentInTx, closeActiveEnrollmentsInTx, getEnrollments, getEnrollment, getEnrollmentForAttendance, findEnrollmentForGradingInTx, findEnrollmentForReport, getClassroomEnrollmentIdsForReport, getActiveEnrollmentsByClassrooms } from './database'

export type CreateEnrollmentDto = Awaited<ReturnType<typeof createEnrollment>>
export type ChangeEnrollmentClassDto = Awaited<ReturnType<typeof changeEnrollmentClass>>
export type WithdrawEnrollmentDto = Awaited<ReturnType<typeof withdrawEnrollment>>
export type CreateEnrollmentInTxDto = Awaited<ReturnType<typeof createEnrollmentInTx>>
export type CloseActiveEnrollmentsInTxDto = Awaited<ReturnType<typeof closeActiveEnrollmentsInTx>>
export type GetEnrollmentsDto = Awaited<ReturnType<typeof getEnrollments>>
export type GetEnrollmentDto = Awaited<ReturnType<typeof getEnrollment>>
export type GetEnrollmentForAttendanceDto = Awaited<ReturnType<typeof getEnrollmentForAttendance>>
export type FindEnrollmentForGradingInTxDto = Awaited<ReturnType<typeof findEnrollmentForGradingInTx>>
export type FindEnrollmentForReportDto = Awaited<ReturnType<typeof findEnrollmentForReport>>
export type GetClassroomEnrollmentIdsForReportDto = Awaited<ReturnType<typeof getClassroomEnrollmentIdsForReport>>
export type GetActiveEnrollmentsByClassroomsDto = Awaited<ReturnType<typeof getActiveEnrollmentsByClassrooms>>
