import { useEffect, useMemo, useState } from 'react'
import { RouterProvider } from '@tanstack/react-router'
import { httpFetch } from '@epe/client/http'
import { loadSession, saveSession, type StoredSession } from '@epe/client/session'
import { HubScreen } from '@epe/client/screens/HubScreen'
import { LoginScreen } from '@epe/client/screens/LoginScreen'
import { createSyncApiFetch } from './lib/syncApiFetch'
import { router } from './router'

export function App() {
  // `undefined` : session en cours de lecture (le jeton vient du coffre du système)
  const [session, setSession] = useState<StoredSession | null | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    loadSession().then((restored) => !cancelled && setSession(restored))
    return () => {
      cancelled = true
    }
  }, [])

  function update(next: StoredSession | null) {
    saveSession(next)
    setSession(next)
  }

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

  if (!session) return <HubScreen initial="" onSelect={(hubUrl) => update({ hubUrl, token: null, schoolId: null })} />

  if (!syncApiFetch || !session.userId || !session.schoolId) {
    return (
      <LoginScreen
        hubUrl={session.hubUrl}
        appName="Enseignant"
        onChangeHub={() => update(null)}
        onReady={(account, schoolId) => update({ ...session, ...account, schoolId })}
      />
    )
  }

  return (
    <RouterProvider
      router={router}
      context={{
        userId: session.userId,
        schoolId: session.schoolId,
        apiFetch: syncApiFetch,
        onLogout: () => update({ ...session, token: null, schoolId: null }),
      }}
    />
  )
}
