import { expect, test } from 'bun:test'
import { buildSetupSteps, countSetupGaps, findNextStep, type SetupCounts } from './schoolSetup'
import { asIsoDate, formatIsoDate, splitYearIntoPeriods, suggestAcademicYearDates } from './academicCalendar'
import { buildClassNames, describeTeacher, excludeExistingNames, parseNameList } from './schoolStructure'

const empty: SetupCounts = { hasCurrentYear: false, termCount: 0, gradeLevelCount: 0, classroomCount: 0, subjectCount: 0, teacherCount: 0,
  classroomsWithoutSubjectCount: 0, classroomsWithoutTeacherCount: 0, classroomsWithoutTimetableCount: 0 }

test('école neuve : première étape = année, suivantes bloquées', () => {
  const steps = buildSetupSteps(empty)
  expect(findNextStep(steps)?.id).toBe('year')
  expect(steps.find((s) => s.id === 'terms')?.blockedBy).not.toBeNull()
  expect(steps.find((s) => s.id === 'classrooms')?.blockedBy).not.toBeNull()
  expect(countSetupGaps(steps)).toBe(8)
})

test('après année, périodes et niveaux : prochaine étape = classes', () => {
  const steps = buildSetupSteps({ ...empty, hasCurrentYear: true, termCount: 3, gradeLevelCount: 13 })
  expect(findNextStep(steps)).toMatchObject({ id: 'classrooms', view: 'classrooms' })
})

test('classes sans matière : affectations à faire, emploi du temps bloqué', () => {
  const steps = buildSetupSteps({ ...empty, hasCurrentYear: true, termCount: 3, gradeLevelCount: 3, classroomCount: 2, subjectCount: 5, teacherCount: 2, classroomsWithoutSubjectCount: 2, classroomsWithoutTeacherCount: 2, classroomsWithoutTimetableCount: 2 })
  const next = findNextStep(steps)
  expect(next?.id).toBe('assignments')
  expect(next?.detail).toContain('2 classes sans matière')
  expect(steps.find((s) => s.id === 'timetable')?.blockedBy).not.toBeNull()
})

test('tout est fait : plus d’étape', () => {
  const steps = buildSetupSteps({ ...empty, hasCurrentYear: true, termCount: 3, gradeLevelCount: 3, classroomCount: 2, subjectCount: 5, teacherCount: 2 })
  expect(findNextStep(steps)).toBeNull()
  expect(countSetupGaps(steps)).toBe(0)
})

test('périodes : trimestres contigus couvrant toute l’année', () => {
  const p = splitYearIntoPeriods('2026-09-01', '2027-06-30', 'TRIMESTER')
  expect(p).toHaveLength(3)
  expect(p[0]).toMatchObject({ name: 'Trimestre 1', startDate: '2026-09-01' })
  expect(p[2].endDate).toBe('2027-06-30')
  for (let i = 1; i < 3; i++) expect(new Date(p[i].startDate).getTime() - new Date(p[i - 1].endDate).getTime()).toBe(86_400_000)
  expect(splitYearIntoPeriods('2026-09-01', '2027-06-30', 'SEMESTER')).toHaveLength(2)
  expect(splitYearIntoPeriods('2026-09-02', '2026-09-01', 'SEMESTER')).toHaveLength(0)
})

test('dates : proposition et texte ISO ou objet Date', () => {
  expect(suggestAcademicYearDates(new Date('2026-12-15T00:00:00Z'))).toEqual({ startDate: '2026-09-01', endDate: '2027-06-30' })
  expect(suggestAcademicYearDates(new Date('2027-03-01T00:00:00Z')).startDate).toBe('2026-09-01')
  expect(suggestAcademicYearDates(new Date('2027-08-01T00:00:00Z')).startDate).toBe('2027-09-01')
  expect(asIsoDate('2026-09-01T00:00:00.000Z')).toBe('2026-09-01')
  expect(asIsoDate(new Date('2026-09-01T00:00:00Z'))).toBe('2026-09-01')
  expect(formatIsoDate(new Date('2027-06-30T00:00:00Z'))).toBe('30/06/2027')
  expect(splitYearIntoPeriods(new Date('2026-09-01T00:00:00Z'), '2027-06-30T00:00:00.000Z', 'SEMESTER')).toHaveLength(2)
})

test('listes de noms et noms de classes', () => {
  expect(parseNameList('Français, Maths\nfrançais ; Anglais')).toEqual(['Français', 'Maths', 'Anglais'])
  expect(excludeExistingNames(['Anglais', 'Éveil'], ['anglais'])).toEqual(['Éveil'])
  expect(buildClassNames('6e', 3)).toEqual(['6e A', '6e B', '6e C'])
  expect(buildClassNames('CP1', 2, 'NUMBERS')).toEqual(['CP1 1', 'CP1 2'])
  expect(describeTeacher({ user: { firstName: null, lastName: null, email: 'a@b.c' } })).toBe('a@b.c')
  expect(describeTeacher({ user: { firstName: 'Ama', lastName: 'Agbo', email: 'a@b.c' } })).toBe('Ama Agbo')
})
