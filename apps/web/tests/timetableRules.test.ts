import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findSlotConflicts, isValidRange, isValidTime, slotsOverlap, toMinutes } from '../src/services/timetable-slot/policy.ts'
import { generateTemporaryPassword } from '../src/services/teacher/policy.ts'

const base = { dayOfWeek: 1, startTime: '08:00', endTime: '09:00', classroomId: 'c1', teacherId: 't1', roomId: 'r1' }

test('heures : format HH:mm strict', () => {
  assert.equal(isValidTime('07:30'), true)
  assert.equal(isValidTime('7:30'), false)
  assert.equal(isValidTime('24:00'), false)
  assert.equal(isValidTime('12:60'), false)
  assert.equal(toMinutes('07:30'), 450)
  assert.ok(Number.isNaN(toMinutes('abc')))
})

test('la fin doit suivre le début', () => {
  assert.equal(isValidRange('08:00', '08:55'), true)
  assert.equal(isValidRange('08:00', '08:00'), false)
  assert.equal(isValidRange('09:00', '08:00'), false)
})

test('chevauchement : bords qui se touchent ne se chevauchent pas', () => {
  assert.equal(slotsOverlap(base, { ...base, startTime: '09:00', endTime: '10:00' }), false)
  assert.equal(slotsOverlap(base, { ...base, startTime: '08:30', endTime: '09:30' }), true)
  assert.equal(slotsOverlap(base, { ...base, startTime: '07:00', endTime: '12:00' }), true)
  assert.equal(slotsOverlap(base, { ...base, dayOfWeek: 2 }), false)
})

test('conflits : classe, enseignant, salle', () => {
  const other = { ...base, classroomId: 'c2', teacherId: 't2', roomId: 'r2' }
  assert.deepEqual(findSlotConflicts(base, [other]), [])
  assert.deepEqual(findSlotConflicts(base, [{ ...other, classroomId: 'c1' }]), ['CLASS'])
  assert.deepEqual(findSlotConflicts(base, [{ ...other, teacherId: 't1' }]), ['TEACHER'])
  assert.deepEqual(findSlotConflicts(base, [{ ...other, roomId: 'r1' }]), ['ROOM'])
  assert.deepEqual(findSlotConflicts(base, [{ ...base }]).sort(), ['CLASS', 'ROOM', 'TEACHER'])
})

test('salle absente : jamais en conflit de salle', () => {
  const noRoom = { ...base, roomId: null }
  assert.deepEqual(findSlotConflicts(noRoom, [{ ...base, classroomId: 'c2', teacherId: 't2', roomId: null }]), [])
})

test('mot de passe provisoire : longueur, alphabet, aléa', () => {
  const a = generateTemporaryPassword()
  assert.equal(a.length, 12)
  assert.match(a, /^[a-zA-Z2-9]+$/)
  assert.doesNotMatch(a, /[0O1lI]/)
  assert.notEqual(a, generateTemporaryPassword())
})
