// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types room
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createRoom, updateRoom, deleteRoom, getRooms, getRoom } from './database'

export type CreateRoomDto = Awaited<ReturnType<typeof createRoom>>
export type UpdateRoomDto = Awaited<ReturnType<typeof updateRoom>>
export type DeleteRoomDto = Awaited<ReturnType<typeof deleteRoom>>
export type GetRoomsDto = Awaited<ReturnType<typeof getRooms>>
export type GetRoomDto = Awaited<ReturnType<typeof getRoom>>
