// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types fee-installment
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { setFeeInstallments, getFeeInstallments, getOverdueInstallments } from './database'

export type SetFeeInstallmentsDto = Awaited<ReturnType<typeof setFeeInstallments>>
export type GetFeeInstallmentsDto = Awaited<ReturnType<typeof getFeeInstallments>>
export type GetOverdueInstallmentsDto = Awaited<ReturnType<typeof getOverdueInstallments>>
