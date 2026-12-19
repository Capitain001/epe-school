// Règles pures de création / modification d'évaluation hors ligne (T1b — D8, D8b, D11b).

export const EVALUATION_TYPES = ['INTERROGATION', 'DEVOIR', 'COMPOSITION', 'EXAMEN_BLANC'] as const
export type EvaluationTypeValue = (typeof EVALUATION_TYPES)[number]

export const EVALUATION_MAX_SCORE_LIMIT = 100
export const EVALUATION_MAX_COEFFICIENT = 10
export const EVALUATION_MAX_PER_BUCKET = 20
export const EVALUATION_MAX_TITLE_LENGTH = 160

export interface EvaluationPolicyInput {
  type: string
  title?: string | null
  maxScore: number
  coefficient: number
  heldAt?: string | Date | null
}

export interface EvaluationRejectionContext {
  input: EvaluationPolicyInput
  classroomExists: boolean
  subjectExists: boolean
  termExists: boolean
  isOwnershipScoped: boolean
  teacherAssignedToClassSubject: boolean
  termInCurrentYear: boolean
  councilClosed: boolean
  termStartDate?: Date | null
  termEndDate?: Date | null
  existingCountInBucket: number
  existing?: {
    isLocked: boolean
    gradeCount: number
    maxScore: number
    coefficient: number
    sameContent: boolean
  } | null
  isUpdateWithBase: boolean
}

/**
 * Règles D11b (1 à 9) : renvoie le motif de rejet métier ou `null` si valide.
 */
export function getEvaluationRejectionReason(ctx: EvaluationRejectionContext): string | null {
  if (!ctx.classroomExists || !ctx.subjectExists || !ctx.termExists) {
    return 'Classe, matière ou trimestre introuvable dans cette école.'
  }
  if (ctx.isOwnershipScoped && !ctx.teacherAssignedToClassSubject) {
    return 'Vous n’êtes pas affecté à cette classe pour cette matière.'
  }
  if (!ctx.termInCurrentYear) {
    return 'Le trimestre n’appartient pas à l’année scolaire courante.'
  }
  if (ctx.councilClosed) {
    return 'Le conseil de classe est clôturé pour ce trimestre.'
  }
  if (!EVALUATION_TYPES.includes(ctx.input.type as EvaluationTypeValue)) {
    return 'Type d’évaluation invalide.'
  }
  if (ctx.input.title && ctx.input.title.trim().length > EVALUATION_MAX_TITLE_LENGTH) {
    return `Le titre ne doit pas dépasser ${EVALUATION_MAX_TITLE_LENGTH} caractères.`
  }
  if (
    !Number.isFinite(ctx.input.maxScore) ||
    ctx.input.maxScore <= 0 ||
    ctx.input.maxScore > EVALUATION_MAX_SCORE_LIMIT
  ) {
    return `Le barème doit être compris entre 0 et ${EVALUATION_MAX_SCORE_LIMIT}.`
  }
  if (
    !Number.isFinite(ctx.input.coefficient) ||
    ctx.input.coefficient <= 0 ||
    ctx.input.coefficient > EVALUATION_MAX_COEFFICIENT
  ) {
    return `Le coefficient doit être compris entre 0 et ${EVALUATION_MAX_COEFFICIENT}.`
  }

  if (ctx.input.heldAt != null && ctx.termStartDate && ctx.termEndDate) {
    const held = ctx.input.heldAt instanceof Date ? ctx.input.heldAt : new Date(ctx.input.heldAt)
    if (Number.isNaN(held.getTime())) {
      return 'Date d’évaluation invalide.'
    }
    const heldDay = held.toISOString().slice(0, 10)
    const startDay = ctx.termStartDate.toISOString().slice(0, 10)
    const endDay = ctx.termEndDate.toISOString().slice(0, 10)
    if (heldDay < startDay || heldDay > endDay) {
      return 'La date de l’évaluation doit être comprise dans l’intervalle du trimestre.'
    }
  }

  if (!ctx.existing) {
    if (ctx.existingCountInBucket >= EVALUATION_MAX_PER_BUCKET) {
      return `Plafond atteint (${EVALUATION_MAX_PER_BUCKET} évaluations par classe, matière et trimestre).`
    }
    return null
  }

  // Évaluation existante :
  if (!ctx.isUpdateWithBase) {
    // Création avec un id déjà existant (D8b)
    if (!ctx.existing.sameContent) {
      return 'Identifiant d’évaluation déjà utilisé avec un contenu différent.'
    }
    return null
  }

  if (ctx.existing.isLocked) {
    return 'Évaluation verrouillée.'
  }
  const scaleChanged =
    ctx.existing.maxScore !== ctx.input.maxScore ||
    ctx.existing.coefficient !== ctx.input.coefficient
  if (ctx.existing.gradeCount > 0 && scaleChanged) {
    return 'Impossible de modifier le barème ou le coefficient après la première note saisie.'
  }

  return null
}

/** Vérifie si un rejeu de création sur le même UUID porte exactement le même contenu (D8b). */
export function isSameEvaluationContent(
  existing: {
    classroomId: string
    subjectId: string
    termId: string
    type: string
    title: string | null
    coefficient: number
    maxScore: number
    heldAt: Date | null
  },
  incoming: {
    classroomId: string
    subjectId: string
    termId: string
    type: string
    title: string | null
    coefficient: number
    maxScore: number
    heldAt: Date | null
  },
): boolean {
  const existingDay = existing.heldAt ? existing.heldAt.toISOString().slice(0, 10) : null
  const incomingDay = incoming.heldAt ? incoming.heldAt.toISOString().slice(0, 10) : null
  return (
    existing.classroomId === incoming.classroomId &&
    existing.subjectId === incoming.subjectId &&
    existing.termId === incoming.termId &&
    existing.type === incoming.type &&
    (existing.title ?? null) === (incoming.title ?? null) &&
    existing.coefficient === incoming.coefficient &&
    existing.maxScore === incoming.maxScore &&
    existingDay === incomingDay
  )
}
