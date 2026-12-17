// Mise en page de la grille hebdomadaire de l'emploi du temps (fonctions pures, testables sans interface).

export const toMinutes = (time: string) => {
  const [hours = '0', minutes = '0'] = time.split(':')
  return Number(hours) * 60 + Number(minutes)
}

export type GridSlot = { startTime: string; endTime: string }

/** Heures pleines affichées : au moins 7 h – 17 h, élargies aux créneaux existants. */
export function gridBounds(slots: GridSlot[], minStartHour = 7, minEndHour = 17) {
  let startHour = minStartHour
  let endHour = minEndHour
  for (const slot of slots) {
    startHour = Math.min(startHour, Math.floor(toMinutes(slot.startTime) / 60))
    endHour = Math.max(endHour, Math.ceil(toMinutes(slot.endTime) / 60))
  }
  return { startHour, endHour: Math.max(endHour, startHour + 1) }
}

/** Position verticale d'un créneau, en pourcentage de la hauteur de la grille. */
export function slotPlacement(slot: GridSlot, bounds: { startHour: number; endHour: number }) {
  const origin = bounds.startHour * 60
  const span = (bounds.endHour - bounds.startHour) * 60
  const start = Math.max(toMinutes(slot.startTime), origin)
  const end = Math.max(Math.min(toMinutes(slot.endTime), bounds.endHour * 60), start)
  return { top: ((start - origin) / span) * 100, height: ((end - start) / span) * 100, minutes: end - start }
}

/** Teinte stable (0–359) propre à une matière : une matière garde sa couleur d'un écran à l'autre. */
export function subjectHue(subjectId: string) {
  let hash = 0
  for (let index = 0; index < subjectId.length; index++) hash = (hash * 31 + subjectId.charCodeAt(index)) >>> 0
  return (hash * 47) % 360
}

/** « 1 h 30 », « 45 min » */
export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} min`
  return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, '0')}`
}
