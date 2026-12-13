import { useMemo, useState } from 'react'
import { createApi } from './lib/api'
import { loadSession, saveSession, type StoredSession } from './lib/session'
import { ClassroomsScreen } from './screens/ClassroomsScreen'
import { HubScreen } from './screens/HubScreen'
import { LoginScreen } from './screens/LoginScreen'

export function App() {
  const [session, setSession] = useState<StoredSession | null>(loadSession)

  function update(next: StoredSession | null) {
    saveSession(next)
    setSession(next)
  }

  const api = useMemo(
    () =>
      session?.token && session.schoolId
        ? createApi(session, () => update({ ...session, token: null, schoolId: null }))
        : null,
    [session],
  )

  if (!session) return <HubScreen initial="" onSelect={(hubUrl) => update({ hubUrl, token: null, schoolId: null })} />
  if (!api) {
    return (
      <LoginScreen
        hubUrl={session.hubUrl}
        onChangeHub={() => update(null)}
        onReady={(token, schoolId) => update({ ...session, token, schoolId })}
      />
    )
  }
  return <ClassroomsScreen api={api} onLogout={() => update({ ...session, token: null, schoolId: null })} />
}
