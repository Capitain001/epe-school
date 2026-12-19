import { useEffect, useMemo, useState } from 'react'
import { RouterProvider } from '@tanstack/react-router'
import { httpFetch } from '@epe/client/http'
import { invoke } from '@tauri-apps/api/core'
import { inTauri, type DiscoveredHub } from '@epe/client/discovery'
import { isLocalHubUrl, reconnectHubById } from '@epe/client/hubTrust'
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
            onReconnect:
              inTauri && session.hubId && session.hubPublicKeyHex
                ? async () => {
                    await invoke('discover_start').catch(() => undefined)
                    const nextUrl = await reconnectHubById({
                      expectedHubId: session.hubId!,
                      expectedPublicKeyHex: session.hubPublicKeyHex!,
                      getDiscoveredHubs: () => invoke<DiscoveredHub[]>('discovered_hubs'),
                      fetch: httpFetch,
                    })
                    if (nextUrl && nextUrl !== session.hubUrl) {
                      update({ ...session, hubUrl: nextUrl })
                    }
                    return nextUrl
                  }
                : undefined,
          })
        : null,
    [session],
  )

  if (session === undefined) return null

  if (!session) {
    return (
      <HubScreen
        initial=""
        onSelect={async (hubUrl) => {
          let hubId: string | undefined
          let hubPublicKeyHex: string | undefined
          if (isLocalHubUrl(hubUrl)) {
            try {
              const res = await httpFetch(`${hubUrl}/api/hub/identity`)
              if (res.ok) {
                const info = (await res.json()) as { hubId?: string; publicKeyHex?: string }
                hubId = info.hubId
                hubPublicKeyHex = info.publicKeyHex
              }
            } catch {
              /* identité récupérable à la reconnexion suivante */
            }
          }
          update({ hubUrl, hubId, hubPublicKeyHex, token: null, schoolId: null })
        }}
      />
    )
  }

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
