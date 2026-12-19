import { useEffect, useMemo, useState } from 'react'
import { RouterProvider } from '@tanstack/react-router'
import { exchangeDesktopCode } from '@epe/client/auth'
import { loadSession, saveSession, type StoredSession } from '@epe/client/session'
import { shouldStopLocalHub } from '@epe/client/sessionRules'
import { HubScreen } from '@epe/client/screens/HubScreen'
import { LoginScreen } from '@epe/client/screens/LoginScreen'
import { buttonClass, FormError, Page, Spinner, Toaster } from '@epe/ui'
import { createApi } from './lib/api'
import { buildDesktopSignupUrl, extractDeepLinkAuthCode } from './lib/deepLink'
import { onAuthDeepLink, openExternalUrl, startHub, stopHub } from './lib/native'
import { router } from './router'

export function App() {
  // `undefined` : session en cours de lecture (le jeton vient du coffre du système)
  const [session, setSession] = useState<StoredSession | null | undefined>(undefined)
  const [localReady, setLocalReady] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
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

  // Retour depuis le signup Web (`epe-school://auth?code=...`) : échange le code contre la session.
  useEffect(() => {
    const hubUrl = session?.hubUrl
    if (!hubUrl) return
    let disposed = false
    let unlisten: (() => void) | undefined

    onAuthDeepLink((rawUrl) => {
      const code = extractDeepLinkAuthCode(rawUrl)
      if (!code) return
      exchangeDesktopCode(hubUrl, code).then((res) => {
        if (disposed || 'error' in res) return
        setSession((current) => {
          if (!current) return current
          const next: StoredSession = { ...current, ...res.data }
          saveSession(next)
          return next
        })
      })
    })
      .then((fn) => {
        if (disposed) fn()
        else unlisten = fn
      })
      .catch(() => {})

    return () => {
      disposed = true
      unlisten?.()
    }
  }, [session?.hubUrl])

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
        onOpenSignup={() => {
          openExternalUrl(buildDesktopSignupUrl(session.hubUrl)).catch((error) => console.warn(error))
        }}
        onReady={(account, schoolId, schoolName) => update({ ...session, ...account, schoolId, schoolName })}
      />
    )
  }
  return (
    <>
      <RouterProvider
        router={router}
        context={{
          api,
          schoolName: session.schoolName,
          hubUrl: session.hubUrl,
          onLogout: () => update({ ...session, token: null, schoolId: null }),
        }}
      />
      <Toaster />
    </>
  )
}
