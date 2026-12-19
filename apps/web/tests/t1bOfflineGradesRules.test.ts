import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  EVALUATION_MAX_PER_BUCKET,
  getEvaluationRejectionReason,
  isSameEvaluationContent,
  type EvaluationRejectionContext,
} from '../src/services/evaluation/policy.ts'
import {
  getGradeRejectionReason,
  GRADE_MAX_REMARK_LENGTH,
  type GradeRejectionContext,
} from '../src/services/grade/policy.ts'

const baseEvalCtx: EvaluationRejectionContext = {
  input: {
    type: 'DEVOIR',
    title: 'Devoir 1',
    maxScore: 20,
    coefficient: 2,
    heldAt: '2026-10-15T10:00:00.000Z',
  },
  classroomExists: true,
  subjectExists: true,
  termExists: true,
  isOwnershipScoped: true,
  teacherAssignedToClassSubject: true,
  termInCurrentYear: true,
  councilClosed: false,
  termStartDate: new Date('2026-09-01T00:00:00.000Z'),
  termEndDate: new Date('2026-12-20T00:00:00.000Z'),
  existingCountInBucket: 3,
  existing: null,
  isUpdateWithBase: false,
}

describe('T1b — D11b (règles de rejet évaluation hors ligne)', () => {
  it('accepte une création conforme', () => {
    assert.equal(getEvaluationRejectionReason(baseEvalCtx), null)
  })

  it('rejette classe/matière/trimestre introuvable, hors affectation, hors année courante ou conseil clôturé', () => {
    assert.ok(getEvaluationRejectionReason({ ...baseEvalCtx, classroomExists: false }))
    assert.ok(getEvaluationRejectionReason({ ...baseEvalCtx, teacherAssignedToClassSubject: false }))
    assert.ok(getEvaluationRejectionReason({ ...baseEvalCtx, termInCurrentYear: false }))
    assert.ok(getEvaluationRejectionReason({ ...baseEvalCtx, councilClosed: true }))
  })

  it('rejette type invalide, barème > 100, coefficient > 10, date hors trimestre et plafond 20', () => {
    assert.ok(
      getEvaluationRejectionReason({
        ...baseEvalCtx,
        input: { ...baseEvalCtx.input, type: 'UNKNOWN' },
      }),
    )
    assert.ok(
      getEvaluationRejectionReason({
        ...baseEvalCtx,
        input: { ...baseEvalCtx.input, maxScore: 101 },
      }),
    )
    assert.ok(
      getEvaluationRejectionReason({
        ...baseEvalCtx,
        input: { ...baseEvalCtx.input, coefficient: 11 },
      }),
    )
    assert.ok(
      getEvaluationRejectionReason({
        ...baseEvalCtx,
        input: { ...baseEvalCtx.input, heldAt: '2027-01-10T10:00:00.000Z' },
      }),
    )
    assert.ok(
      getEvaluationRejectionReason({
        ...baseEvalCtx,
        existingCountInBucket: EVALUATION_MAX_PER_BUCKET,
      }),
    )
  })

  it('D8b & D11b-8 : rejeu même contenu accepté, collision contenu différent rejetée, barème verrouillé après 1re note', () => {
    assert.equal(
      getEvaluationRejectionReason({
        ...baseEvalCtx,
        isUpdateWithBase: false,
        existing: { isLocked: false, gradeCount: 0, maxScore: 20, coefficient: 2, sameContent: true },
      }),
      null,
    )
    assert.ok(
      getEvaluationRejectionReason({
        ...baseEvalCtx,
        isUpdateWithBase: false,
        existing: { isLocked: false, gradeCount: 0, maxScore: 20, coefficient: 2, sameContent: false },
      }),
    )
    // Modification titre autorisée même avec notes
    assert.equal(
      getEvaluationRejectionReason({
        ...baseEvalCtx,
        isUpdateWithBase: true,
        existing: { isLocked: false, gradeCount: 5, maxScore: 20, coefficient: 2, sameContent: false },
      }),
      null,
    )
    // Modification barème après 1re note refusée
    assert.ok(
      getEvaluationRejectionReason({
        ...baseEvalCtx,
        isUpdateWithBase: true,
        input: { ...baseEvalCtx.input, maxScore: 10 },
        existing: { isLocked: false, gradeCount: 1, maxScore: 20, coefficient: 2, sameContent: false },
      }),
    )
    // Évaluation verrouillée refusée
    assert.ok(
      getEvaluationRejectionReason({
        ...baseEvalCtx,
        isUpdateWithBase: true,
        existing: { isLocked: true, gradeCount: 0, maxScore: 20, coefficient: 2, sameContent: false },
      }),
    )
  })

  it('isSameEvaluationContent détecte les rejeux identiques et les divergences', () => {
    const a = {
      classroomId: 'c1',
      subjectId: 's1',
      termId: 't1',
      type: 'DEVOIR',
      title: 'D1',
      coefficient: 1,
      maxScore: 20,
      heldAt: new Date('2026-10-15T08:00:00.000Z'),
    }
    assert.equal(isSameEvaluationContent(a, { ...a, heldAt: new Date('2026-10-15T14:00:00.000Z') }), true)
    assert.equal(isSameEvaluationContent(a, { ...a, maxScore: 10 }), false)
  })
})

const baseGradeCtx: GradeRejectionContext = {
  evaluationExists: true,
  evaluationIsLocked: false,
  evaluationMaxScore: 20,
  evaluationClassroomId: 'c1',
  enrollmentExists: true,
  enrollmentIsActive: true,
  enrollmentClassroomId: 'c1',
  isOwnershipScoped: true,
  teacherAssignedToClassSubject: true,
  status: 'GRADED',
  score: 15.5,
  remark: 'Bon travail',
}

describe('T1b — D11 & D12 (règles de rejet note hors ligne)', () => {
  it('accepte une note valide et un statut ABSENT sans score', () => {
    assert.equal(getGradeRejectionReason(baseGradeCtx), null)
    assert.equal(
      getGradeRejectionReason({ ...baseGradeCtx, status: 'ABSENT', score: null }),
      null,
    )
  })

  it('rejette évaluation verrouillée (D12), hors affectation, élève hors classe, bornes score et appréciation trop longue', () => {
    assert.match(
      getGradeRejectionReason({ ...baseGradeCtx, evaluationIsLocked: true }) ?? '',
      /verrouillée/i,
    )
    assert.ok(getGradeRejectionReason({ ...baseGradeCtx, teacherAssignedToClassSubject: false }))
    assert.ok(getGradeRejectionReason({ ...baseGradeCtx, enrollmentClassroomId: 'c2' }))
    assert.ok(getGradeRejectionReason({ ...baseGradeCtx, enrollmentIsActive: false }))
    assert.ok(getGradeRejectionReason({ ...baseGradeCtx, score: 21 }))
    assert.ok(getGradeRejectionReason({ ...baseGradeCtx, status: 'EXCUSED', score: 10 }))
    assert.ok(
      getGradeRejectionReason({
        ...baseGradeCtx,
        remark: 'x'.repeat(GRADE_MAX_REMARK_LENGTH + 1),
      }),
    )
  })
})
