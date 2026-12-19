import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveHonor, validateGradingScale } from '../src/services/grading-scale/policy.ts'
import { computeSubjectAverage, computeWeightedAverage, validateGradeEntry } from '../src/services/grade/policy.ts'
import { canPublishReportCard, canRevokeReportCard, nextReportCardVersion } from '../src/services/report-card/policy.ts'

test('grading-scale : validation barème et résolution de mention', () => {
  const honors = [
    { min: 10, label: 'Passable' },
    { min: 12, label: 'Assez bien' },
    { min: 14, label: 'Bien' },
    { min: 16, label: 'Très bien' },
  ]
  assert.deepEqual(validateGradingScale({ maxScore: 20, passMark: 10, honors }), { ok: true })
  assert.equal(validateGradingScale({ maxScore: 10, passMark: 12, honors: [] }).ok, false)
  assert.equal(validateGradingScale({ maxScore: 10, passMark: 5, honors }).ok, false)

  assert.equal(resolveHonor(16.5, honors), 'Très bien')
  assert.equal(resolveHonor(14, honors), 'Bien')
  assert.equal(resolveHonor(9.99, honors), null)
  assert.equal(resolveHonor(null, honors), null)
})

test('grade : score obligatoire ⇔ GRADED et borné à maxScore', () => {
  assert.deepEqual(validateGradeEntry({ status: 'GRADED', score: 15, maxScore: 20 }), { ok: true, score: 15 })
  assert.equal(validateGradeEntry({ status: 'GRADED', score: null, maxScore: 20 }).ok, false)
  assert.equal(validateGradeEntry({ status: 'GRADED', score: 21, maxScore: 20 }).ok, false)
  assert.equal(validateGradeEntry({ status: 'GRADED', score: -1, maxScore: 20 }).ok, false)
  assert.deepEqual(validateGradeEntry({ status: 'ABSENT', score: null, maxScore: 20 }), { ok: true, score: null })
  assert.equal(validateGradeEntry({ status: 'EXCUSED', score: 0, maxScore: 20 }).ok, false)
})

test('grade : moyenne matière ramenée sur /20, gestion ABSENT et EXCUSED', () => {
  const points = [
    { status: 'GRADED' as const, score: 8, maxScore: 10, coefficient: 1 }, // 16/20 coeff 1
    { status: 'GRADED' as const, score: 12, maxScore: 20, coefficient: 2 }, // 12/20 coeff 2
    { status: 'EXCUSED' as const, score: null, maxScore: 20, coefficient: 1 }, // exclu
    { status: 'ABSENT' as const, score: null, maxScore: 20, coefficient: 1 },
  ]
  // ABSENT exclu : (16*1 + 12*2) / 3 = 13.33
  assert.equal(computeSubjectAverage(points, { targetScale: 20, absentAsZero: false }), 13.33)
  // ABSENT = 0 : (16*1 + 12*2 + 0*1) / 4 = 10
  assert.equal(computeSubjectAverage(points, { targetScale: 20, absentAsZero: true }), 10)
  // Moyenne générale pondérée
  assert.equal(
    computeWeightedAverage([
      { average: 14, coefficient: 4 },
      { average: 11, coefficient: 2 },
      { average: null, coefficient: 2 },
    ]),
    13,
  )
})

test('report-card : conseil clôturé requis, un seul PUBLISHED, révocation + version suivante', () => {
  assert.equal(canPublishReportCard({ isAnnual: false, councilClosed: false, hasPublishedVersion: false }).ok, false)
  assert.deepEqual(canPublishReportCard({ isAnnual: false, councilClosed: true, hasPublishedVersion: false }), { ok: true })
  assert.deepEqual(canPublishReportCard({ isAnnual: true, councilClosed: false, hasPublishedVersion: false }), { ok: true })
  assert.equal(canPublishReportCard({ isAnnual: false, councilClosed: true, hasPublishedVersion: true }).ok, false)

  assert.deepEqual(canRevokeReportCard('PUBLISHED'), { ok: true })
  assert.equal(canRevokeReportCard('REVOKED').ok, false)
  assert.equal(canRevokeReportCard('DRAFT').ok, false)

  assert.equal(nextReportCardVersion([]), 1)
  assert.equal(nextReportCardVersion([1, 2]), 3)
})
