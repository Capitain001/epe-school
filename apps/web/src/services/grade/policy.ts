// Règles pures de saisie de notes et calcul de moyennes à la volée (testables sans DB).

export type GradeStatusValue = 'GRADED' | 'ABSENT' | 'EXCUSED' | 'NOT_GRADED'

export function validateGradeEntry(input: {
  status: GradeStatusValue
  score: number | null | undefined
  maxScore: number
}): { ok: true; score: number | null } | { ok: false; reason: string } {
  if (input.status === 'GRADED') {
    if (input.score === null || input.score === undefined || Number.isNaN(input.score)) {
      return { ok: false, reason: 'Une note est obligatoire lorsque le statut est « Noté ».' }
    }
    if (input.score < 0 || input.score > input.maxScore) {
      return { ok: false, reason: `La note doit être comprise entre 0 et ${input.maxScore}.` }
    }
    return { ok: true, score: input.score }
  }

  if (input.score !== null && input.score !== undefined) {
    return { ok: false, reason: 'Aucune note numérique ne doit être saisie pour un statut autre que « Noté ».' }
  }
  return { ok: true, score: null }
}

export type GradePoint = {
  status: GradeStatusValue
  score: number | null
  maxScore: number
  coefficient: number
}

/**
 * Calcule la moyenne d'une matière ramenée sur `targetScale` (ex. 20 ou 10).
 * - `GRADED` : ramené sur `targetScale` puis pondéré par `coefficient`.
 * - `ABSENT` : vaut 0 si `absentAsZero = true`, sinon exclu.
 * - `EXCUSED` / `NOT_GRADED` : toujours exclu.
 */
export function computeSubjectAverage(
  grades: readonly GradePoint[],
  options: { targetScale?: number; absentAsZero?: boolean } = {},
): number | null {
  const targetScale = options.targetScale ?? 20
  const absentAsZero = options.absentAsZero ?? false

  let weightedSum = 0
  let totalCoeff = 0

  for (const g of grades) {
    if (g.coefficient <= 0 || g.maxScore <= 0) continue
    if (g.status === 'GRADED' && g.score !== null) {
      weightedSum += (g.score / g.maxScore) * targetScale * g.coefficient
      totalCoeff += g.coefficient
    } else if (g.status === 'ABSENT' && absentAsZero) {
      totalCoeff += g.coefficient
    }
  }

  if (totalCoeff === 0) return null
  return Math.round((weightedSum / totalCoeff) * 100) / 100
}

/** Moyenne générale pondérée à partir des moyennes par matière. */
export function computeWeightedAverage(
  subjects: readonly { average: number | null; coefficient: number }[],
): number | null {
  let sum = 0
  let coeff = 0
  for (const s of subjects) {
    if (s.average === null || s.coefficient <= 0) continue
    sum += s.average * s.coefficient
    coeff += s.coefficient
  }
  if (coeff === 0) return null
  return Math.round((sum / coeff) * 100) / 100
}

export const GRADE_MAX_REMARK_LENGTH = 300

export interface GradeRejectionContext {
  evaluationExists: boolean
  evaluationIsLocked: boolean
  evaluationMaxScore: number
  evaluationClassroomId: string | null
  enrollmentExists: boolean
  enrollmentIsActive: boolean
  enrollmentClassroomId: string | null
  isOwnershipScoped: boolean
  teacherAssignedToClassSubject: boolean
  status: GradeStatusValue
  score: number | null | undefined
  remark: string | null | undefined
}

/** Règles D11 (1 à 6) + D12 : renvoie le motif de rejet définitif ou `null` si valide. */
export function getGradeRejectionReason(ctx: GradeRejectionContext): string | null {
  if (!ctx.evaluationExists || !ctx.enrollmentExists) {
    return 'Évaluation ou inscription introuvable dans cette école.'
  }
  if (ctx.evaluationIsLocked) {
    return 'Évaluation verrouillée.'
  }
  if (ctx.isOwnershipScoped && !ctx.teacherAssignedToClassSubject) {
    return 'Vous n’êtes pas affecté à cette classe pour cette matière.'
  }
  if (!ctx.enrollmentIsActive || ctx.enrollmentClassroomId !== ctx.evaluationClassroomId) {
    return 'Élève non inscrit activement dans la classe de cette évaluation.'
  }
  const entry = validateGradeEntry({
    status: ctx.status,
    score: ctx.score,
    maxScore: ctx.evaluationMaxScore,
  })
  if (!entry.ok) return entry.reason
  if (ctx.remark && ctx.remark.trim().length > GRADE_MAX_REMARK_LENGTH) {
    return `L’appréciation ne doit pas dépasser ${GRADE_MAX_REMARK_LENGTH} caractères.`
  }
  return null
}
