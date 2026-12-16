// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types enrollment
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createEnrollment, changeEnrollmentClass, withdrawEnrollment, getEnrollments, getEnrollment, getEnrollmentForAttendance, getActiveEnrollmentsByClassrooms } from './database'

export type CreateEnrollmentDto = Awaited<ReturnType<typeof createEnrollment>>
export type ChangeEnrollmentClassDto = Awaited<ReturnType<typeof changeEnrollmentClass>>
export type WithdrawEnrollmentDto = Awaited<ReturnType<typeof withdrawEnrollment>>
export type GetEnrollmentsDto = Awaited<ReturnType<typeof getEnrollments>>
export type GetEnrollmentDto = Awaited<ReturnType<typeof getEnrollment>>
export type GetEnrollmentForAttendanceDto = Awaited<ReturnType<typeof getEnrollmentForAttendance>>
export type GetActiveEnrollmentsByClassroomsDto = Awaited<ReturnType<typeof getActiveEnrollmentsByClassrooms>>
