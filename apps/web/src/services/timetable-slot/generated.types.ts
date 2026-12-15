// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types timetable-slot
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createTimetableSlot, updateTimetableSlot, removeTimetableSlot, getTimetableSlotForAttendance, getTeacherTimetableSlots, getTimetableSlots, countTeacherTimetableSlots } from './database'

export type CreateTimetableSlotDto = Awaited<ReturnType<typeof createTimetableSlot>>
export type UpdateTimetableSlotDto = Awaited<ReturnType<typeof updateTimetableSlot>>
export type RemoveTimetableSlotDto = Awaited<ReturnType<typeof removeTimetableSlot>>
export type GetTimetableSlotForAttendanceDto = Awaited<ReturnType<typeof getTimetableSlotForAttendance>>
export type GetTeacherTimetableSlotsDto = Awaited<ReturnType<typeof getTeacherTimetableSlots>>
export type GetTimetableSlotsDto = Awaited<ReturnType<typeof getTimetableSlots>>
export type CountTeacherTimetableSlotsDto = Awaited<ReturnType<typeof countTeacherTimetableSlots>>
