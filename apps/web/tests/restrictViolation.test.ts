import test from 'node:test'
import assert from 'node:assert/strict'
import { describeRestrictViolation, parseRestrictViolation } from '../src/utils/server/restrictViolation.ts'

const subject = 'Database error. Code: `23001`. Message: `update or delete on table "Subject" violates RESTRICT setting of foreign key constraint "ClassSubject_subjectId_schoolId_fkey" on table "ClassSubject"`'
const level = 'update or delete on table "GradeLevel" violates RESTRICT setting of foreign key constraint "Classroom_gradeLevelId_schoolId_fkey" on table "Classroom"'

test('refus RESTRICT : contrainte et table bloquante lues dans le message', () => {
  assert.deepEqual(parseRestrictViolation(subject), { constraint: 'ClassSubject_subjectId_schoolId_fkey', blockingTable: 'ClassSubject' })
  assert.equal(parseRestrictViolation(level)?.blockingTable, 'Classroom')
})

test('autre message : pas un refus RESTRICT', () => {
  assert.equal(parseRestrictViolation('duplicate key value violates unique constraint'), null)
})

test('phrase utilisateur : ce qui bloque, sinon la phrase générique', () => {
  assert.match(describeRestrictViolation(parseRestrictViolation(subject)!, 'x'), /utilisé par les matières d’une classe/)
  assert.match(describeRestrictViolation(parseRestrictViolation(level)!, 'x'), /utilisé par des classes/)
  assert.equal(describeRestrictViolation({ blockingTable: 'Inconnue', constraint: null }, 'x'), 'x')
})
