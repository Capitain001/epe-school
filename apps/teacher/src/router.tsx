import {
  createHashHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  Navigate,
  Outlet,
} from '@tanstack/react-router'
import type { createSyncApiFetch } from './lib/syncApiFetch'
import { AttendanceScreen } from './screens/AttendanceScreen'

/** Fourni par `App` (session ouverte) à chaque rendu du routeur. */
export type RouterContext = {
  userId: string
  schoolId: string
  apiFetch: ReturnType<typeof createSyncApiFetch>
  onLogout: () => void
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: Outlet,
  // Chemin inconnu (hash modifié) : retour à l'appel
  notFoundComponent: () => <Navigate to="/" replace />,
})

// Seul écran pour l'instant : l'appel. Les prochains (notes hors ligne…) deviennent des routes ici.
const attendanceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: function AttendanceRoute() {
    const { userId, schoolId, apiFetch, onLogout } = rootRoute.useRouteContext()
    return <AttendanceScreen userId={userId} schoolId={schoolId} apiFetch={apiFetch} onLogout={onLogout} />
  },
})

export const router = createRouter({
  routeTree: rootRoute.addChildren([attendanceRoute]),
  history: createHashHistory(),
  // Le contexte réel est donné à `RouterProvider` par `App`
  context: undefined as unknown as RouterContext,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
