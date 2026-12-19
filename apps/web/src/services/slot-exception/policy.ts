// Règles pures des exceptions ponctuelles de créneau (testables sans base de données).

export type SlotExceptionKindValue = 'CANCELED' | 'SUBSTITUTED' | 'MOVED'

export function validateSlotExceptionShape(input: {
  kind: SlotExceptionKindValue
  substituteTeacherId?: string | null
  roomId?: string | null
  periodId?: string | null
}): { ok: true } | { ok: false; reason: string } {
  if (input.kind === 'SUBSTITUTED' && !input.substituteTeacherId) {
    return { ok: false, reason: 'Un enseignant remplaçant est requis pour un remplacement.' }
  }
  if (input.kind === 'MOVED' && !input.roomId && !input.periodId) {
    return { ok: false, reason: 'Indiquez une nouvelle salle ou une nouvelle période pour un déplacement.' }
  }
  return { ok: true }
}
