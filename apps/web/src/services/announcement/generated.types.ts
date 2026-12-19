// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types announcement
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createAnnouncement, markAnnouncementPublishedInTx, getAnnouncements, findAnnouncementForPublish } from './database'

export type CreateAnnouncementDto = Awaited<ReturnType<typeof createAnnouncement>>
export type MarkAnnouncementPublishedInTxDto = Awaited<ReturnType<typeof markAnnouncementPublishedInTx>>
export type GetAnnouncementsDto = Awaited<ReturnType<typeof getAnnouncements>>
export type FindAnnouncementForPublishDto = Awaited<ReturnType<typeof findAnnouncementForPublish>>
