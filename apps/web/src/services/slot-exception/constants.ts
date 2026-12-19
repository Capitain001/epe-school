import type { SlotExceptionKind } from '@/generated/prisma/client'

export const SLOT_EXCEPTION_KINDS = [
  'CANCELED',
  'SUBSTITUTED',
  'MOVED',
] as const satisfies readonly SlotExceptionKind[]

export const SLOT_EXCEPTION_KIND_LABELS: Record<SlotExceptionKind, string> = {
  CANCELED: 'Annulé',
  SUBSTITUTED: 'Remplacé',
  MOVED: 'Déplacé',
}
