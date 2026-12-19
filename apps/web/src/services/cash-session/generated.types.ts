// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types cash-session
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { openCashSession, closeCashSession, getCashSessions, findOpenCashSessionForCashier, findOpenCashSessionById } from './database'

export type OpenCashSessionDto = Awaited<ReturnType<typeof openCashSession>>
export type CloseCashSessionDto = Awaited<ReturnType<typeof closeCashSession>>
export type GetCashSessionsDto = Awaited<ReturnType<typeof getCashSessions>>
export type FindOpenCashSessionForCashierDto = Awaited<ReturnType<typeof findOpenCashSessionForCashier>>
export type FindOpenCashSessionByIdDto = Awaited<ReturnType<typeof findOpenCashSessionById>>
