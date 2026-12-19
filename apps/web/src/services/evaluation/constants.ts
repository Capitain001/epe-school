import type { EvaluationType } from '@/generated/prisma/client'

export const EVALUATION_TYPES = [
  'INTERROGATION',
  'DEVOIR',
  'COMPOSITION',
  'EXAMEN_BLANC',
] as const satisfies readonly EvaluationType[]

export const EVALUATION_TYPE_LABELS: Record<EvaluationType, string> = {
  INTERROGATION: 'Interrogation',
  DEVOIR: 'Devoir',
  COMPOSITION: 'Composition',
  EXAMEN_BLANC: 'Examen blanc',
}
