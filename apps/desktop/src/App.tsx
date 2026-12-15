import { useEffect, useMemo, useState } from 'react'
import { createApi } from './lib/api'
import { httpFetch } from './lib/http'
import { startHub, stopHub } from './lib/native'
import { createSyncApiFetch } from './lib/syncApiFetch'
import { loadSession, saveSession, type StoredSession } from './lib/session'
import { shouldStopLocalHub } from './lib/sessionRules'
import { AttendanceScreen } from './screens/AttendanceScreen'
import { ClassroomsScreen } from './screens/ClassroomsScreen'
import { HubScreen } from './screens/HubScreen'
import { LoginScreen } from './screens/LoginScreen'
import { buttonClass, FormError, Page } from './ui'

export function App() {
  // `undefined` : session en cours de lecture (le jeton vient du coffre du système)
  const [session, setSession] = useState<StoredSession | null | undefined>(undefined)
  const [localReady, setLocalReady] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [screen, setScreen] = useState<'classrooms' | 'attendance'>('classrooms')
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

  // Stable tant que la session ne change pas : la synchro périodique en dépend
  const syncApiFetch = useMemo(
    () =>
      session?.token
        ? createSyncApiFetch({
            hubUrl: session.hubUrl,
            token: session.token,
            fetch: httpFetch,
            onExpired: () => update({ ...session, token: null, schoolId: null }),
          })
        : null,
    [session],
  )

  if (session === undefined) return null

  if (!session) return <HubScreen initial="" onSelect={(hubUrl, local) => update({ hubUrl, token: null, schoolId: null, local })} />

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
          <p className="text-sm text-[var(--muted)]">Démarrage…</p>
        )}
      </Page>
    )
  }

  if (!api) {
    return (
      <LoginScreen
        hubUrl={session.hubUrl}
        onChangeHub={() => update(null)}
        onReady={(account, schoolId) => update({ ...session, ...account, schoolId })}
      />
    )
  }
  if (screen === 'attendance' && syncApiFetch && session.userId && session.schoolId) {
    return (
      <AttendanceScreen
        userId={session.userId}
        schoolId={session.schoolId}
        apiFetch={syncApiFetch}
        onBack={() => setScreen('classrooms')}
      />
    )
  }
  return (
    <ClassroomsScreen
      api={api}
      onOpenAttendance={() => setScreen('attendance')}
      onLogout={() => update({ ...session, token: null, schoolId: null })}
    />
  )
}
