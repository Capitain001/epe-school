import type { ComponentType } from 'react'
import {
  createHashHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  Navigate,
} from '@tanstack/react-router'
import type { createApi } from './lib/api'
import { PATHS } from './lib/views'
import { Shell } from './Shell'
import { AccessScreen } from './screens/AccessScreen'
import { ClassroomsScreen } from './screens/ClassroomsScreen'
import { HomeScreen } from './screens/HomeScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { StudentsScreen } from './screens/StudentsScreen'
import { SubjectsScreen } from './screens/SubjectsScreen'
import { TeachersScreen } from './screens/TeachersScreen'
import { TimetableScreen } from './screens/TimetableScreen'
import { YearScreen } from './screens/YearScreen'

type Api = ReturnType<typeof createApi>

/** Fourni par `App` (session ouverte) à chaque rendu du routeur. */
export type RouterContext = {
  api: Api
  schoolName?: string
  hubUrl: string
  onLogout: () => void
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: function RootLayout() {
    const { schoolName, hubUrl, onLogout } = rootRoute.useRouteContext()
    return <Shell schoolName={schoolName} hubUrl={hubUrl} onLogout={onLogout} />
  },
  // Chemin inconnu (ancien lien, hash modifié) : retour à l'accueil
  notFoundComponent: () => <Navigate to={PATHS.home} replace />,
})

/** Écran qui ne dépend que de l'API de la session. */
function withApi(Screen: ComponentType<{ api: Api }>) {
  return function RouteScreen() {
    const { api } = rootRoute.useRouteContext()
    return <Screen api={api} />
  }
}

const screenRoute = (path: (typeof PATHS)[keyof typeof PATHS], Screen: ComponentType<{ api: Api }>) =>
  createRoute({ getParentRoute: () => rootRoute, path, component: withApi(Screen) })

const homeRoute = screenRoute(PATHS.home, HomeScreen)
const yearRoute = screenRoute(PATHS.year, YearScreen)
const subjectsRoute = screenRoute(PATHS.subjects, SubjectsScreen)
const studentsRoute = screenRoute(PATHS.students, StudentsScreen)
const teachersRoute = screenRoute(PATHS.teachers, TeachersScreen)
const timetableRoute = screenRoute(PATHS.timetable, TimetableScreen)
const accessRoute = screenRoute(PATHS.access, AccessScreen)
const settingsRoute = createRoute({ getParentRoute: () => rootRoute, path: PATHS.settings, component: SettingsScreen })

type ClassroomsSearch = { classroom?: string }

// La classe ouverte est dans l'URL (`#/classrooms?classroom=<id>`) : retour arrière et rechargement la retrouvent.
const classroomsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: PATHS.classrooms,
  validateSearch: (search: Record<string, unknown>): ClassroomsSearch => ({
    classroom: typeof search.classroom === 'string' && search.classroom ? search.classroom : undefined,
  }),
  component: function ClassroomsRoute() {
    const { api } = rootRoute.useRouteContext()
    // Annotation explicite : la route se référence elle-même, TypeScript ne peut pas l'inférer ici
    const { classroom }: ClassroomsSearch = classroomsRoute.useSearch()
    const navigate = classroomsRoute.useNavigate()
    return (
      <ClassroomsScreen
        api={api}
        openId={classroom}
        onOpen={(id) => navigate({ search: { classroom: id ?? undefined } })}
      />
    )
  },
})

const routeTree = rootRoute.addChildren([
  homeRoute,
  yearRoute,
  classroomsRoute,
  subjectsRoute,
  studentsRoute,
  teachersRoute,
  timetableRoute,
  accessRoute,
  settingsRoute,
])

export const router = createRouter({
  routeTree,
  // Hash : fonctionne tel quel dans la fenêtre Tauri (aucune règle de réécriture côté serveur)
  history: createHashHistory(),
  // Le contexte réel est donné à `RouterProvider` par `App`
  context: undefined as unknown as RouterContext,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
