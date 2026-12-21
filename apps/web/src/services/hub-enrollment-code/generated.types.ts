// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types hub-enrollment-code
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createHubEnrollmentCode, consumeHubEnrollmentCodeInTx, findHubEnrollmentCodeByHash } from './database'

export type CreateHubEnrollmentCodeDto = Awaited<ReturnType<typeof createHubEnrollmentCode>>
export type ConsumeHubEnrollmentCodeInTxDto = Awaited<ReturnType<typeof consumeHubEnrollmentCodeInTx>>
export type FindHubEnrollmentCodeByHashDto = Awaited<ReturnType<typeof findHubEnrollmentCodeByHash>>
