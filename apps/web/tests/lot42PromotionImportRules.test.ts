import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { planClassroomPromotion } from '../src/modules/admission/promoteClassroomPolicy.ts'
import { parseGradeImportCell, validateGradeImportRows } from '../src/modules/import/policy.ts'

describe('Lot 4.2.a — planClassroomPromotion (idempotence & décisions)', () => {
  it('classe PROMOTED, REPEAT, EXCLUDED, décision manquante et déjà inscrits sans deviner', () => {
    const plan = planClassroomPromotion(
      [
        { enrollmentId: 'e1', studentId: 's1', matricule: 'M01', studentName: 'A', finalDecision: 'PROMOTED' },
        { enrollmentId: 'e2', studentId: 's2', matricule: 'M02', studentName: 'B', finalDecision: 'REPEAT' },
        { enrollmentId: 'e3', studentId: 's3', matricule: 'M03', studentName: 'C', finalDecision: 'EXCLUDED' },
        { enrollmentId: 'e4', studentId: 's4', matricule: 'M04', studentName: 'D', finalDecision: null },
        { enrollmentId: 'e5', studentId: 's5', matricule: 'M05', studentName: 'E', finalDecision: 'PROMOTED' },
      ],
      new Set(['s5']),
      { promotedClassroomId: 'c-5e', repeatClassroomId: 'c-6e-next' },
    )

    assert.equal(plan.counts.toCreate, 2)
    assert.equal(plan.counts.toCloseOnly, 1)
    assert.equal(plan.counts.skippedAlreadyEnrolled, 1)
    assert.equal(plan.counts.missingDecision, 1)
    assert.equal(plan.counts.errors, 0)
    assert.equal(plan.toCreate[0]!.targetClassroomId, 'c-5e')
    assert.equal(plan.toCreate[0]!.isRepeater, false)
    assert.equal(plan.toCreate[1]!.targetClassroomId, 'c-6e-next')
    assert.equal(plan.toCreate[1]!.isRepeater, true)
  })

  it('signale une erreur si le mapping est absent pour PROMOTED ou REPEAT', () => {
    const plan = planClassroomPromotion(
      [{ enrollmentId: 'e1', studentId: 's1', matricule: 'M01', studentName: 'A', finalDecision: 'PROMOTED' }],
      new Set(),
      {},
    )
    assert.equal(plan.counts.errors, 1)
    assert.equal(plan.counts.toCreate, 0)
  })
})

describe('Lot 4.2.b — ImportKind.GRADES (parse & validation)', () => {
  it('parse nombre FR, ABS, DISP, vide et rejette le texte arbitraire', () => {
    assert.deepEqual(parseGradeImportCell('14,5'), { status: 'GRADED', score: 14.5 })
    assert.deepEqual(parseGradeImportCell('ABS'), { status: 'ABSENT', score: null })
    assert.deepEqual(parseGradeImportCell('DISP'), { status: 'EXCUSED', score: null })
    assert.deepEqual(parseGradeImportCell(''), { status: 'NOT_GRADED', score: null })
    assert.equal('error' in parseGradeImportCell('xyz'), true)
  })

  it('valide matricule, classe, bornes maxScore, isLocked et génère NormalizedGradeRow', () => {
    const ctx = {
      defaultEvaluationId: 'ev1',
      evaluationsById: new Map([
        ['ev1', { id: 'ev1', classroomId: 'c1', maxScore: 20, isLocked: false }],
        ['ev-locked', { id: 'ev-locked', classroomId: 'c1', maxScore: 20, isLocked: true }],
      ]),
      activeEnrollmentsByKey: new Map([
        ['M01::c1', 'enr1'],
        ['M02::c1', 'enr2'],
      ]),
    }

    const res = validateGradeImportRows(
      [
        { matricule: 'M01', note: '16,5', remark: 'Bien' },
        { matricule: 'M02', note: 'ABS' },
        { matricule: 'M01', note: '25' }, // hors bornes
        { matricule: 'M99', note: '12' }, // élève hors classe
        { matricule: 'M01', evaluationId: 'ev-locked', note: '10' }, // verrouillée
      ],
      ctx,
    )

    assert.equal(res.validRows, 2)
    assert.equal(res.errorRows, 3)
    assert.equal(res.rows[0]!.status, 'VALID')
    assert.equal(res.rows[0]!.data.enrollmentId, 'enr1')
    assert.equal(res.rows[0]!.data.score, 16.5)
    assert.equal(res.rows[1]!.data.status, 'ABSENT')
    assert.equal(res.rows[1]!.data.score, null)
  })
})
