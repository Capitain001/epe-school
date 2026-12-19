// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types student-fee
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createStudentFeesInTx, createStudentFee, applyStudentFeeDiscount, getStudentFees, findStudentFeeNetDue } from './database'

export type CreateStudentFeesInTxDto = Awaited<ReturnType<typeof createStudentFeesInTx>>
export type CreateStudentFeeDto = Awaited<ReturnType<typeof createStudentFee>>
export type ApplyStudentFeeDiscountDto = Awaited<ReturnType<typeof applyStudentFeeDiscount>>
export type GetStudentFeesDto = Awaited<ReturnType<typeof getStudentFees>>
export type FindStudentFeeNetDueDto = Awaited<ReturnType<typeof findStudentFeeNetDue>>
