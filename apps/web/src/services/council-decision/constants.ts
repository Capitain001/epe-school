import type { CouncilDistinction } from '@/generated/prisma/client'

export const COUNCIL_DISTINCTIONS = [
  'HONOR_ROLL',
  'ENCOURAGEMENT',
  'CONGRATULATIONS',
  'WARNING_WORK',
  'WARNING_CONDUCT',
  'BLAME',
] as const satisfies readonly CouncilDistinction[]

export const COUNCIL_DISTINCTION_LABELS: Record<CouncilDistinction, string> = {
  HONOR_ROLL: 'Tableau d’honneur',
  ENCOURAGEMENT: 'Encouragements',
  CONGRATULATIONS: 'Félicitations',
  WARNING_WORK: 'Avertissement travail',
  WARNING_CONDUCT: 'Avertissement conduite',
  BLAME: 'Blâme',
}
