import type { NumberSequenceKind } from '@/generated/prisma/client'

export const NUMBER_SEQUENCE_KINDS = [
  'RECEIPT',
  'MATRICULE',
] as const satisfies readonly NumberSequenceKind[]

export const DEFAULT_RANGE_SIZE: Record<NumberSequenceKind, number> = {
  RECEIPT: 500,
  MATRICULE: 200,
}
