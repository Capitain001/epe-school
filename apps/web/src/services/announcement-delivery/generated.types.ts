// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types announcement-delivery
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createAnnouncementDeliveriesInTx, markAnnouncementDeliveryRead, getAnnouncementDeliveries } from './database'

export type CreateAnnouncementDeliveriesInTxDto = Awaited<ReturnType<typeof createAnnouncementDeliveriesInTx>>
export type MarkAnnouncementDeliveryReadDto = Awaited<ReturnType<typeof markAnnouncementDeliveryRead>>
export type GetAnnouncementDeliveriesDto = Awaited<ReturnType<typeof getAnnouncementDeliveries>>
