// Règles pures de réinscription en lot par classe (Lot 4.2.a — testables sans DB).

export type FinalDecisionValue = 'PROMOTED' | 'REPEAT' | 'EXCLUDED'

export interface SourceEnrollmentItem {
  enrollmentId: string
  studentId: string
  matricule: string
  studentName: string
  finalDecision: FinalDecisionValue | null
}

export interface PromotionMapping {
  promotedClassroomId?: string | null
  repeatClassroomId?: string | null
}

export interface PlannedCreation {
  sourceEnrollmentId: string
  studentId: string
  matricule: string
  studentName: string
  targetClassroomId: string
  isRepeater: boolean
  decision: 'PROMOTED' | 'REPEAT'
}

export interface PlannedClosureOnly {
  sourceEnrollmentId: string
  studentId: string
  matricule: string
  studentName: string
  decision: 'EXCLUDED'
}

export interface PlannedSkipped {
  sourceEnrollmentId: string
  studentId: string
  matricule: string
  studentName: string
  reason: string
}

export interface ClassroomPromotionPlan {
  toCreate: PlannedCreation[]
  toCloseOnly: PlannedClosureOnly[]
  skippedAlreadyEnrolled: PlannedSkipped[]
  missingDecision: PlannedSkipped[]
  errors: PlannedSkipped[]
  counts: {
    total: number
    toCreate: number
    toCloseOnly: number
    skippedAlreadyEnrolled: number
    missingDecision: number
    errors: number
  }
}

/**
 * Calcule le plan de réinscription d'une classe vers une année cible.
 * - Idempotent : un élève déjà inscrit sur l'année cible est ignoré (`skippedAlreadyEnrolled`).
 * - `finalDecision === null` n'est jamais deviné (`missingDecision`).
 * - `EXCLUDED` clôture l'inscription source sans créer de nouvelle inscription.
 */
export function planClassroomPromotion(
  enrollments: readonly SourceEnrollmentItem[],
  existingTargetStudentIds: ReadonlySet<string>,
  mapping: PromotionMapping,
): ClassroomPromotionPlan {
  const toCreate: PlannedCreation[] = []
  const toCloseOnly: PlannedClosureOnly[] = []
  const skippedAlreadyEnrolled: PlannedSkipped[] = []
  const missingDecision: PlannedSkipped[] = []
  const errors: PlannedSkipped[] = []

  for (const e of enrollments) {
    if (existingTargetStudentIds.has(e.studentId)) {
      skippedAlreadyEnrolled.push({
        sourceEnrollmentId: e.enrollmentId,
        studentId: e.studentId,
        matricule: e.matricule,
        studentName: e.studentName,
        reason: 'Déjà inscrit sur l’année cible',
      })
      continue
    }

    if (e.finalDecision === null) {
      missingDecision.push({
        sourceEnrollmentId: e.enrollmentId,
        studentId: e.studentId,
        matricule: e.matricule,
        studentName: e.studentName,
        reason: 'Décision de conseil de classe manquante',
      })
      continue
    }

    if (e.finalDecision === 'EXCLUDED') {
      toCloseOnly.push({
        sourceEnrollmentId: e.enrollmentId,
        studentId: e.studentId,
        matricule: e.matricule,
        studentName: e.studentName,
        decision: 'EXCLUDED',
      })
      continue
    }

    if (e.finalDecision === 'PROMOTED') {
      if (!mapping.promotedClassroomId) {
        errors.push({
          sourceEnrollmentId: e.enrollmentId,
          studentId: e.studentId,
          matricule: e.matricule,
          studentName: e.studentName,
          reason: 'Classe cible non renseignée pour les admis (PROMOTED)',
        })
        continue
      }
      toCreate.push({
        sourceEnrollmentId: e.enrollmentId,
        studentId: e.studentId,
        matricule: e.matricule,
        studentName: e.studentName,
        targetClassroomId: mapping.promotedClassroomId,
        isRepeater: false,
        decision: 'PROMOTED',
      })
      continue
    }

    if (e.finalDecision === 'REPEAT') {
      if (!mapping.repeatClassroomId) {
        errors.push({
          sourceEnrollmentId: e.enrollmentId,
          studentId: e.studentId,
          matricule: e.matricule,
          studentName: e.studentName,
          reason: 'Classe cible de redoublement non renseignée (REPEAT)',
        })
        continue
      }
      toCreate.push({
        sourceEnrollmentId: e.enrollmentId,
        studentId: e.studentId,
        matricule: e.matricule,
        studentName: e.studentName,
        targetClassroomId: mapping.repeatClassroomId,
        isRepeater: true,
        decision: 'REPEAT',
      })
    }
  }

  return {
    toCreate,
    toCloseOnly,
    skippedAlreadyEnrolled,
    missingDecision,
    errors,
    counts: {
      total: enrollments.length,
      toCreate: toCreate.length,
      toCloseOnly: toCloseOnly.length,
      skippedAlreadyEnrolled: skippedAlreadyEnrolled.length,
      missingDecision: missingDecision.length,
      errors: errors.length,
    },
  }
}
