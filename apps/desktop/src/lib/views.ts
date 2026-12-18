import type { IconName } from '@epe/ui'

// Écrans de l'application école : source unique pour les routes, la barre latérale,
// la palette de commandes et les raccourcis Alt+1…9. Module pur (testable sans interface).

/** Chemin de chaque écran (historique « hash » : `#/classrooms`). */
export const PATHS = {
  home: '/',
  year: '/year',
  classrooms: '/classrooms',
  subjects: '/subjects',
  students: '/students',
  teachers: '/teachers',
  timetable: '/timetable',
  access: '/access',
  settings: '/settings',
} as const

type ViewDef = {
  id: keyof typeof PATHS
  to: (typeof PATHS)[keyof typeof PATHS]
  label: string
  group: string
  icon: IconName
  /** Une ligne sous le titre de la page. */
  hint: string
  /** Largeur du contenu (classes Tailwind complètes, générées statiquement). */
  width: string
  keywords: string
}

export const VIEWS = [
  { id: 'home', to: PATHS.home, label: 'Accueil', group: 'Pilotage', icon: 'home', hint: 'Où en est la mise en place de l’école.', width: 'max-w-none', keywords: 'tableau de bord étapes démarrer' },
  { id: 'year', to: PATHS.year, label: 'Année', group: 'Structure', icon: 'calendar', hint: 'Années scolaires et leurs périodes.', width: 'max-w-5xl', keywords: 'année scolaire trimestre semestre période' },
  { id: 'classrooms', to: PATHS.classrooms, label: 'Classes', group: 'Structure', icon: 'classes', hint: 'Niveaux, classes, matières et enseignants par classe.', width: 'max-w-none', keywords: 'niveau cycle classe coefficient' },
  { id: 'subjects', to: PATHS.subjects, label: 'Matières et salles', group: 'Structure', icon: 'book', hint: 'Les matières enseignées et les salles disponibles.', width: 'max-w-5xl', keywords: 'matière salle discipline' },
  { id: 'students', to: PATHS.students, label: 'Élèves', group: 'Personnes', icon: 'graduation', hint: 'Dossiers des élèves et leur classe de l’année.', width: 'max-w-none', keywords: 'élève matricule inscription affectation classe admission' },
  { id: 'teachers', to: PATHS.teachers, label: 'Enseignants', group: 'Personnes', icon: 'users', hint: 'Comptes et fiches des enseignants.', width: 'max-w-none', keywords: 'professeur compte mot de passe' },
  { id: 'timetable', to: PATHS.timetable, label: 'Emploi du temps', group: 'Planning', icon: 'clock', hint: 'Créneaux par classe, enseignant et salle.', width: 'max-w-none', keywords: 'horaire créneau séance planning' },
  { id: 'access', to: PATHS.access, label: 'Accès', group: 'Administration', icon: 'shield', hint: 'Comptes, connexions récentes, blocages.', width: 'max-w-none', keywords: 'sécurité session appareil bloquer connexion' },
  { id: 'settings', to: PATHS.settings, label: 'Paramètres', group: 'Administration', icon: 'sliders', hint: 'Préférences de l’application sur cet appareil.', width: 'max-w-5xl', keywords: 'réglages thème sombre clair apparence préférences configuration' },
] as const satisfies readonly ViewDef[]

export type ViewId = (typeof VIEWS)[number]['id']

export const GROUPS = [...new Set(VIEWS.map((v) => v.group))]

/** Écran correspondant à un chemin (barre oblique finale ignorée) ; l'accueil à défaut. */
export function viewForPath(pathname: string) {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return VIEWS.find((view) => view.to === path) ?? VIEWS[0]
}
