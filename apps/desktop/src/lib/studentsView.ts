// Règles d'affichage de la liste des élèves (fonctions pures, testées).
import { matchesQuery } from '@epe/client/search'

export type StudentStatus = 'ACTIVE' | 'TRANSFERRED' | 'ALUMNI' | 'INACTIVE'
export type StudentRow = {
  id: string
  matricule: string
  firstName: string
  lastName: string
  status: StudentStatus
  classroomId: string | null
}

export const STUDENT_STATUS_LABEL: Record<StudentStatus, string> = {
  ACTIVE: 'Actif',
  TRANSFERRED: 'Transféré',
  ALUMNI: 'Ancien élève',
  INACTIVE: 'Inactif',
}
export const SEX_LABEL = { MALE: 'Masculin', FEMALE: 'Féminin' } as const

/** « NOM Prénoms » */
export const formatStudentName = ({ firstName, lastName }: Pick<StudentRow, 'firstName' | 'lastName'>) =>
  `${lastName.toUpperCase()} ${firstName}`.trim()

/** Filtre de classe : tout, sans classe, ou une classe précise. */
export type ClassFilter = 'ALL' | 'NONE' | (string & {})
/** Filtre de statut : les actifs (défaut), ou tous les dossiers. */
export type StatusFilter = 'ACTIVE' | 'ALL'

export function filterStudents(rows: StudentRow[], { query, classroom, status }: { query: string; classroom: ClassFilter; status: StatusFilter }) {
  return rows.filter((row) => {
    if (status === 'ACTIVE' && row.status !== 'ACTIVE') return false
    if (classroom === 'NONE' && row.classroomId !== null) return false
    if (classroom !== 'ALL' && classroom !== 'NONE' && row.classroomId !== classroom) return false
    return matchesQuery(query, row.firstName, row.lastName, row.matricule)
  })
}

/** Effectif d'une classe pour l'affichage d'un choix : « 6e A · 38/40 », « complète » si pleine. */
export function describeClassroomChoice(c: { name: string; enrolled: number; maxStudents: number | null }) {
  const full = c.maxStudents !== null && c.enrolled >= c.maxStudents
  const count = c.maxStudents !== null ? `${c.enrolled}/${c.maxStudents}` : `${c.enrolled}`
  return { label: `${c.name} · ${count}${full ? ' · complète' : ''}`, full }
}
