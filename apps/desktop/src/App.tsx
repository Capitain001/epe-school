import { useEffect, useMemo, useState } from 'react'
import { loadSession, saveSession, type StoredSession } from '@epe/client/session'
import { shouldStopLocalHub } from '@epe/client/sessionRules'
import { HubScreen } from '@epe/client/screens/HubScreen'
import { LoginScreen } from '@epe/client/screens/LoginScreen'
import { buttonClass, FormError, Page, Spinner, Toaster } from '@epe/client/ui'
import { createApi } from './lib/api'
import { startHub, stopHub } from './lib/native'
import { Shell, type ViewId } from './Shell'
import { HomeScreen } from './screens/HomeScreen'
import { YearScreen } from './screens/YearScreen'
import { SubjectsScreen } from './screens/SubjectsScreen'
import { ClassroomsScreen } from './screens/ClassroomsScreen'
import { AccessScreen } from './screens/AccessScreen'
import { StudentsScreen } from './screens/StudentsScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { TeachersScreen } from './screens/TeachersScreen'
import { TimetableScreen } from './screens/TimetableScreen'

export function App() {
  // `undefined` : session en cours de lecture (le jeton vient du coffre du système)
  const [session, setSession] = useState<StoredSession | null | undefined>(undefined)
  const [localReady, setLocalReady] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [view, setView] = useState<ViewId>('home')
  const needsLocal = !!session?.local

  useEffect(() => {
    let cancelled = false
    loadSession().then((restored) => !cancelled && setSession(restored))
    return () => {
      cancelled = true
    }
  }, [])

  function update(next: StoredSession | null) {
    if (shouldStopLocalHub(session ?? null, next)) stopHub().catch((error) => console.warn(error))
    saveSession(next)
    setSession(next)
  }

  // Hub de cet appareil : relancé à l'ouverture (idempotent) ; le port peut avoir changé
  useEffect(() => {
    setLocalReady(false)
    setLocalError(null)
    if (!needsLocal) return
    let cancelled = false
    startHub().then(
      (hub) => {
        if (cancelled) return
        setLocalReady(true)
        setSession((current) => {
          if (!current || current.hubUrl === hub.url) return current
          const next = { ...current, hubUrl: hub.url }
          saveSession(next)
          return next
        })
      },
      (error) => !cancelled && setLocalError(String(error)),
    )
    return () => {
      cancelled = true
    }
  }, [needsLocal])

  const api = useMemo(
    () =>
      session?.token && session.schoolId
        ? createApi(session, () => update({ ...session, token: null, schoolId: null }))
        : null,
    [session],
  )

  if (session === undefined) return null

  if (!session) {
    return (
      <HubScreen
        initial=""
        onStartLocalHub={startHub}
        onSelect={(hubUrl, local) => update({ hubUrl, token: null, schoolId: null, local })}
      />
    )
  }

  if (needsLocal && !localReady) {
    return (
      <Page title="Serveur de l’école">
        {localError ? (
          <div className="max-w-md space-y-4">
            <FormError message={localError} />
            <button className={buttonClass} onClick={() => update(null)}>
              Changer de serveur
            </button>
          </div>
        ) : (
          <p className="flex items-center gap-2 text-sm text-[var(--muted)]">
            <Spinner size={14} />
            Démarrage du serveur de l’école…
          </p>
        )}
      </Page>
    )
  }

  if (!api) {
    return (
      <LoginScreen
        hubUrl={session.hubUrl}
        appName="École"
        onChangeHub={() => update(null)}
        onReady={(account, schoolId, schoolName) => update({ ...session, ...account, schoolId, schoolName })}
      />
    )
  }
  return (
    <>
      <Shell
        view={view}
        onNavigate={setView}
        onLogout={() => update({ ...session, token: null, schoolId: null })}
        schoolName={session.schoolName}
        hubUrl={session.hubUrl}
      >
        {view === 'home' && <HomeScreen api={api} onNavigate={setView} />}
        {view === 'year' && <YearScreen api={api} />}
        {view === 'classrooms' && <ClassroomsScreen api={api} onNavigate={setView} />}
        {view === 'subjects' && <SubjectsScreen api={api} />}
        {view === 'students' && <StudentsScreen api={api} onNavigate={setView} />}
      {view === 'teachers' && <TeachersScreen api={api} />}
        {view === 'timetable' && <TimetableScreen api={api} onNavigate={setView} />}
        {view === 'access' && <AccessScreen api={api} />}
      {view === 'settings' && <SettingsScreen />}
      </Shell>
      <Toaster />
    </>
  )
}
