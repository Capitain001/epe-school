//src\app\login\page.tsx
'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useState } from 'react'
import { authClient } from '@/lib/auth-client'
import {
  getActiveSchoolsRequest,
  setActiveSchoolRequest,
  type ActiveSchool,
} from '@/client/auth/authRequests'
import { POST_AUTH_PATH, resolveSafeNextPath } from '@/client/auth/postAuthRedirect'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { Field, FormError } from '@/components/auth/Field'

const buttonClass =
  'inline-flex h-10 items-center justify-center rounded-xs bg-foreground px-4 text-sm font-medium text-background disabled:pointer-events-none disabled:opacity-50'
const selectClass =
  'h-10 w-full rounded-xs border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring'

function LoginForm() {
  const router = useRouter()
  const params = useSearchParams()
  const next = resolveSafeNextPath(params.get('next'))
  const changed = params.get('changed') === '1'
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [schools, setSchools] = useState<ActiveSchool[]>([])
  const [selectedSchoolId, setSelectedSchoolId] = useState('')

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setPending(true)
    setError(null)
    const { data: signedIn, error: signInError } = await authClient.signIn.email({
      email: String(form.get('email')).trim().toLowerCase(),
      password: String(form.get('password')),
    })
    if (signInError) {
      // 403 : refus de l'école (compte ou appareil bloqué), son message est destiné à l'utilisateur.
      setError(signInError.status === 403 && signInError.message ? signInError.message : 'Email ou mot de passe incorrect')
      setPending(false)
      return
    }

    // Mot de passe provisoire ou fixé par l'école : à remplacer avant toute chose.
    if ((signedIn?.user as { mustChangePassword?: boolean } | undefined)?.mustChangePassword) {
      router.replace('/change-password')
      return
    }

    if (next.startsWith('/invitation/')) {
      router.replace(next)
      return
    }

    const result = await getActiveSchoolsRequest()
    if ('error' in result) {
      setError(result.error)
      setPending(false)
      return
    }
    const availableSchools = [...new Map(
      result.data.schools.map(({ school }) => [school.id, school]),
    ).values()]
    if (availableSchools.length === 1) {
      const active = await setActiveSchoolRequest(availableSchools[0]!.id)
      if ('error' in active) {
        setError(active.error)
        setPending(false)
        return
      }
      router.replace(next)
      return
    }
    if (availableSchools.length === 0) {
      if (next === POST_AUTH_PATH) {
        setError('Aucune école n’est rattachée à ce compte.')
        setPending(false)
        return
      }
      router.replace(next)
      return
    }

    setSchools(availableSchools)
    setSelectedSchoolId(availableSchools[0]!.id)
    setPending(false)
  }

  async function chooseSchool(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError(null)
    const result = await setActiveSchoolRequest(selectedSchoolId)
    if ('error' in result) {
      setError(result.error)
      setPending(false)
      return
    }
    router.replace(next)
  }

  return (
    <AuthLayout
      title={schools.length ? 'Choisir une école' : 'Connexion'}
      description={schools.length ? 'Sélectionnez le contexte de travail.' : 'Accédez à votre établissement.'}
      footer={
        schools.length ? undefined : (
          <>
            Pas encore d’école ?{' '}
            <Link href="/register" className="text-foreground underline underline-offset-4">Créer un compte</Link>
          </>
        )
      }
    >
      {schools.length ? (
        <form onSubmit={chooseSchool} className="grid gap-5">
          <div className="grid gap-2">
            <label htmlFor="school" className="text-sm font-medium text-foreground">École</label>
            <select id="school" className={selectClass} value={selectedSchoolId} onChange={(event) => setSelectedSchoolId(event.target.value)}>
              {schools.map((school) => <option key={school.id} value={school.id}>{school.name}</option>)}
            </select>
          </div>
          <FormError message={error} />
          <button type="submit" className={buttonClass} disabled={pending}>
            {pending ? 'Sélection…' : 'Continuer'}
          </button>
        </form>
      ) : (
        <form onSubmit={onSubmit} className="grid gap-5">
          <Field id="email" label="Email" type="email" autoComplete="email" required />
          <Field id="password" label="Mot de passe" type="password" autoComplete="current-password" required />
          {changed && !error && <p className="text-sm text-muted-foreground">Mot de passe changé : reconnectez-vous.</p>}
          <FormError message={error} />
          <button type="submit" className={buttonClass} disabled={pending}>
            {pending ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>
}
