// Règles pures pour les écrans Lot 5 (barèmes, évaluations, notes, conseils, bulletins).
import type { Tone } from '@epe/ui'

export type EvaluationType = 'INTERROGATION' | 'DEVOIR' | 'COMPOSITION' | 'EXAMEN_BLANC'
export type GradeStatus = 'GRADED' | 'ABSENT' | 'EXCUSED' | 'NOT_GRADED'
export type CouncilDistinction =
  | 'HONOR_ROLL'
  | 'ENCOURAGEMENT'
  | 'CONGRATULATIONS'
  | 'WARNING_WORK'
  | 'WARNING_CONDUCT'
  | 'BLAME'
export type ReportCardStatus = 'DRAFT' | 'PUBLISHED' | 'REVOKED'

export const EVALUATION_TYPE_LABEL: Record<EvaluationType, string> = {
  INTERROGATION: 'Interrogation',
  DEVOIR: 'Devoir',
  COMPOSITION: 'Composition',
  EXAMEN_BLANC: 'Examen blanc',
}

export const GRADE_STATUS_LABEL: Record<GradeStatus, string> = {
  GRADED: 'Noté',
  ABSENT: 'Absent',
  EXCUSED: 'Excusé',
  NOT_GRADED: 'Non noté',
}

export const COUNCIL_DISTINCTION_LABEL: Record<CouncilDistinction, string> = {
  HONOR_ROLL: 'Tableau d’honneur',
  ENCOURAGEMENT: 'Encouragements',
  CONGRATULATIONS: 'Félicitations',
  WARNING_WORK: 'Avertissement travail',
  WARNING_CONDUCT: 'Avertissement conduite',
  BLAME: 'Blâme',
}

export const REPORT_CARD_STATUS_LABEL: Record<ReportCardStatus, string> = {
  DRAFT: 'Brouillon',
  PUBLISHED: 'Publié',
  REVOKED: 'Révoqué',
}

export const REPORT_CARD_STATUS_TONE: Record<ReportCardStatus, Tone> = {
  DRAFT: 'neutral',
  PUBLISHED: 'success',
  REVOKED: 'danger',
}

export const STANDARD_SCALE_20 = {
  name: 'Barème standard /20',
  maxScore: 20,
  passMark: 10,
  honors: [
    { min: 10, label: 'Passable' },
    { min: 12, label: 'Assez bien' },
    { min: 14, label: 'Bien' },
    { min: 16, label: 'Très bien' },
  ],
}

export type ReportCardSnapshotV1 = {
  schemaVersion: number
  generatedAt: string
  student: { id: string; matricule: string; firstName: string | null; lastName: string | null }
  classroom: { id: string; name: string; gradeLevel: string }
  scale: { maxScore: number; passMark: number }
  subjects: {
    subjectId: string
    subjectName: string
    subjectCode: string | null
    coefficient: number
    average: number | null
    appreciation: string | null
  }[]
  generalAverage: number | null
  honor: string | null
  councilDecision: { distinction: CouncilDistinction | null; appreciation: string | null } | null
}

/** Formate une ligne d'échelle de mentions : « ≥ 10 Passable · ≥ 12 Assez bien … ». */
export function formatHonorsSummary(honors: unknown): string {
  if (!Array.isArray(honors) || honors.length === 0) return 'Aucune mention'
  return honors
    .filter((h): h is { min: number; label: string } => typeof h === 'object' && h !== null && 'min' in h && 'label' in h)
    .sort((a, b) => a.min - b.min)
    .map((h) => `≥ ${h.min} ${h.label}`)
    .join(' · ')
}
