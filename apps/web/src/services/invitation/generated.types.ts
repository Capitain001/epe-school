// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types invitation
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createInvitation, consumeInvitation, getPendingInvitationByToken } from './database'

export type CreateInvitationDto = Awaited<ReturnType<typeof createInvitation>>
export type ConsumeInvitationDto = Awaited<ReturnType<typeof consumeInvitation>>
export type GetPendingInvitationByTokenDto = Awaited<ReturnType<typeof getPendingInvitationByToken>>
