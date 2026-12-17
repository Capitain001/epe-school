import { describe, expect, test } from 'bun:test'
import { describeClassroomChoice, filterStudents, formatStudentName, type StudentRow } from './studentsView'

const rows: StudentRow[] = [
  { id: '1', matricule: '2026-0001', firstName: 'Kossi', lastName: 'Mensah', status: 'ACTIVE', classroomId: 'c1' },
  { id: '2', matricule: '2026-0002', firstName: 'Ama', lastName: 'Agbeko', status: 'ACTIVE', classroomId: null },
  { id: '3', matricule: '2025-0007', firstName: 'Yao', lastName: 'Dossou', status: 'ALUMNI', classroomId: null },
]
const base = { query: '', classroom: 'ALL', status: 'ACTIVE' } as const

describe('liste des élèves', () => {
  test('nom affiché : NOM Prénoms', () => expect(formatStudentName(rows[0]!)).toBe('MENSAH Kossi'))
  test('par défaut seuls les actifs', () => expect(filterStudents(rows, base).map((r) => r.id)).toEqual(['1', '2']))
  test('tous les statuts', () => expect(filterStudents(rows, { ...base, status: 'ALL' })).toHaveLength(3))
  test('sans classe', () => expect(filterStudents(rows, { ...base, classroom: 'NONE' }).map((r) => r.id)).toEqual(['2']))
  test('une classe précise', () => expect(filterStudents(rows, { ...base, classroom: 'c1' }).map((r) => r.id)).toEqual(['1']))
  test('recherche par nom ou matricule', () => {
    expect(filterStudents(rows, { ...base, query: 'agbeko' }).map((r) => r.id)).toEqual(['2'])
    expect(filterStudents(rows, { ...base, query: '0001' }).map((r) => r.id)).toEqual(['1'])
  })
  test('choix de classe : effectif et complète', () => {
    expect(describeClassroomChoice({ name: '6e A', enrolled: 38, maxStudents: 40 })).toEqual({ label: '6e A · 38/40', full: false })
    expect(describeClassroomChoice({ name: '6e B', enrolled: 40, maxStudents: 40 }).full).toBe(true)
    expect(describeClassroomChoice({ name: '5e A', enrolled: 12, maxStudents: null }).label).toBe('5e A · 12')
  })
})
