// Parcours de mise en place d'une école : quelles étapes sont faites, laquelle vient ensuite.
// Fonctions pures (testables sans interface) ; l'écran d'accueil ne fait que les afficher.

export type SetupView = 'year' | 'classrooms' | 'subjects' | 'teachers' | 'timetable'

export type SetupCounts = {
  hasCurrentYear: boolean
  termCount: number
  gradeLevelCount: number
  classroomCount: number
  subjectCount: number
  teacherCount: number
  classroomsWithoutSubjectCount: number
  classroomsWithoutTeacherCount: number
  classroomsWithoutTimetableCount: number
}

export type SetupStep = {
  id: 'year' | 'terms' | 'levels' | 'classrooms' | 'subjects' | 'teachers' | 'assignments' | 'timetable'
  label: string
  /** Ce qui manque, ou l'état atteint. */
  detail: string
  done: boolean
  /** Étape impossible tant que les précédentes ne sont pas faites. */
  blockedBy: string | null
  view: SetupView
}

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`

export function buildSetupSteps(c: SetupCounts): SetupStep[] {
  const noClass = c.classroomCount === 0
  const assignmentsDone = !noClass && c.classroomsWithoutSubjectCount === 0 && c.classroomsWithoutTeacherCount === 0
  return [
    { id: 'year', label: 'Année scolaire', view: 'year', done: c.hasCurrentYear, blockedBy: null,
      detail: c.hasCurrentYear ? 'Année en cours définie' : 'Créez l’année scolaire en cours' },
    { id: 'terms', label: 'Trimestres ou semestres', view: 'year', done: c.termCount > 0,
      blockedBy: c.hasCurrentYear ? null : 'Créez d’abord l’année scolaire',
      detail: c.termCount > 0 ? plural(c.termCount, 'période', 'périodes') : 'Découpez l’année en périodes' },
    { id: 'levels', label: 'Niveaux', view: 'classrooms', done: c.gradeLevelCount > 0, blockedBy: null,
      detail: c.gradeLevelCount > 0 ? plural(c.gradeLevelCount, 'niveau', 'niveaux') : 'Ajoutez primaire, collège ou lycée' },
    { id: 'classrooms', label: 'Classes', view: 'classrooms', done: c.classroomCount > 0,
      blockedBy: !c.hasCurrentYear ? 'Créez d’abord l’année scolaire' : c.gradeLevelCount === 0 ? 'Ajoutez d’abord les niveaux' : null,
      detail: c.classroomCount > 0 ? plural(c.classroomCount, 'classe', 'classes') : 'Créez les classes de l’année' },
    { id: 'subjects', label: 'Matières', view: 'subjects', done: c.subjectCount > 0, blockedBy: null,
      detail: c.subjectCount > 0 ? plural(c.subjectCount, 'matière', 'matières') : 'Ajoutez les matières enseignées' },
    { id: 'teachers', label: 'Enseignants', view: 'teachers', done: c.teacherCount > 0, blockedBy: null,
      detail: c.teacherCount > 0 ? plural(c.teacherCount, 'enseignant', 'enseignants') : 'Créez les comptes enseignants' },
    { id: 'assignments', label: 'Matières et enseignants par classe', view: 'classrooms', done: assignmentsDone,
      blockedBy: noClass ? 'Créez d’abord les classes' : c.subjectCount === 0 ? 'Ajoutez d’abord les matières' : null,
      detail: noClass ? 'Aucune classe' : assignmentsDone ? 'Chaque classe a ses matières et enseignants'
        : [c.classroomsWithoutSubjectCount > 0 && `${plural(c.classroomsWithoutSubjectCount, 'classe', 'classes')} sans matière`,
           c.classroomsWithoutTeacherCount > 0 && `${plural(c.classroomsWithoutTeacherCount, 'classe', 'classes')} sans enseignant`]
            .filter(Boolean).join(' · ') },
    { id: 'timetable', label: 'Emploi du temps', view: 'timetable',
      done: !noClass && c.classroomsWithoutTimetableCount === 0,
      blockedBy: !assignmentsDone ? 'Affectez d’abord matières et enseignants' : null,
      detail: noClass ? 'Aucune classe' : c.classroomsWithoutTimetableCount === 0 ? 'Toutes les classes ont des séances'
        : `${plural(c.classroomsWithoutTimetableCount, 'classe', 'classes')} sans séance` },
  ]
}

/** Première étape à faire et non bloquée. */
export const findNextStep = (steps: SetupStep[]) => steps.find((s) => !s.done && !s.blockedBy) ?? null

export const countSetupGaps = (steps: SetupStep[]) => steps.filter((s) => !s.done).length
