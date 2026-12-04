//src\app\invitation\[token]\page.tsx
'use client'

import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'
import { authClient } from '@/lib/auth-client'
import {
  acceptInvitationRequest,
  getInvitationRequest,
  setActiveSchoolRequest,
  type InvitationPreview,
  type InvitableRole,
} from '@/client/auth/authRequests'
import { buildLoginUrl, POST_AUTH_PATH } from '@/client/auth/postAuthRedirect'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { Field, FormError } from '@/components/auth/Field'

const ROLE_LABELS: Record<InvitableRole, string> = {
  ADMIN: 'Administrateur',
  DIRECTOR: 'Directeur',
  PERSONNEL: 'Personnel administratif',
  TEACHER: 'Enseignant',
}
const buttonClass =
  'inline-flex h-10 items-center justify-center rounded-xs bg-foreground px-4 text-sm font-medium text-background disabled:pointer-events-none disabled:opacity-50'
const outlineButtonClass =
  'inline-flex h-10 items-center justify-center rounded-xs border border-border bg-background px-4 text-sm font-medium text-foreground disabled:pointer-events-none disabled:opacity-50'

function InvitationContent() {
  const { token } = useParams<{ token: string }>()
  const router = useRouter()
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const [invitation, setInvitation] = useState<InvitationPreview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    let active = true
    void getInvitationRequest(token).then((result) => {
      if (!active) return
      if ('error' in result) setError(result.error)
      else setInvitation(result.data)
      setLoading(false)
    })
    return () => { active = false }
  }, [token])

  if (loading || sessionPending) {
    return <AuthLayout title="Invitation" description="Chargement…">{null}</AuthLayout>
  }
  if (!invitation) {
    return (
      <AuthLayout title="Invitation invalide" description={error ?? 'Ce lien est expiré ou déjà utilisé.'}>
        <Link href="/login" className="text-sm text-foreground underline underline-offset-4">Retour à la connexion</Link>
      </AuthLayout>
    )
  }

  const invitedEmail = invitation.email
  const signedIn = Boolean(session)
  const sameEmail = session?.user.email?.toLowerCase() === invitation.email.toLowerCase()
  const loginUrl = buildLoginUrl(`/invitation/${token}`)
  const expiresAt = invitation.expiresAt
    ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(invitation.expiresAt))
    : null

  async function accept(account?: { password: string; firstName: string; lastName: string }) {
    setPending(true)
    setError(null)
    const accepted = await acceptInvitationRequest(token, account)
    if ('error' in accepted) {
      setError(accepted.error)
      setPending(false)
      return
    }

    if (account) {
      try {
        const { error: signInError } = await authClient.signIn.email({
          email: invitedEmail,
          password: account.password,
        })
        if (signInError) {
          router.replace(buildLoginUrl(POST_AUTH_PATH))
          return
        }
      } catch (cause) {
        console.error('Automatic sign-in failed after invitation', cause)
        router.replace(buildLoginUrl(POST_AUTH_PATH))
        return
      }
    } else if (!signedIn) {
      router.replace(loginUrl)
      return
    }

    const active = await setActiveSchoolRequest(accepted.data.schoolId)
    if ('error' in active) {
      setError(active.error)
      setPending(false)
      return
    }
    router.replace(POST_AUTH_PATH)
  }

  async function onCreateAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    await accept({
      password: String(form.get('password')),
      firstName: String(form.get('firstName')),
      lastName: String(form.get('lastName')),
    })
  }

  async function signOutCurrentAccount() {
    setError(null)
    const result = await authClient.signOut()
    if (result.error) {
      setError('Impossible de changer de compte pour le moment.')
    }
  }

  return (
    <AuthLayout
      title={`Rejoindre ${invitation.schoolName}`}
      description={`Invitation comme ${ROLE_LABELS[invitation.role].toLowerCase()} pour ${invitation.email}${expiresAt ? `. Valable jusqu’au ${expiresAt}.` : '.'}`}
    >
      {signedIn && sameEmail ? (
        <div className="grid gap-5">
          <FormError message={error} />
          <button onClick={() => void accept()} disabled={pending} className={buttonClass}>
            {pending ? 'Validation…' : 'Accepter l’invitation'}
          </button>
        </div>
      ) : signedIn ? (
        <div className="grid gap-4 text-sm text-muted-foreground">
          <p>Connecté avec {session?.user.email}. Cette invitation est destinée à {invitation.email}.</p>
          <FormError message={error} />
          <button onClick={() => void signOutCurrentAccount()} className={outlineButtonClass}>Changer de compte</button>
        </div>
      ) : invitation.hasAccount ? (
        <div className="grid gap-4">
          <p className="text-sm text-muted-foreground">Connectez-vous avec {invitation.email} pour accepter.</p>
          <Link href={loginUrl} className={buttonClass}>Se connecter</Link>
        </div>
      ) : (
        <form onSubmit={onCreateAccount} className="grid gap-5">
          <div className="grid grid-cols-2 gap-4">
            <Field id="firstName" label="Prénom" autoComplete="given-name" required />
            <Field id="lastName" label="Nom" autoComplete="family-name" required />
          </div>
          <Field id="password" label="Mot de passe" type="password" autoComplete="new-password" minLength={8} required />
          <FormError message={error} />
          <button type="submit" disabled={pending} className={buttonClass}>
            {pending ? 'Création…' : 'Créer mon compte et rejoindre'}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}

export default function InvitationPage() {
  return (
    <Suspense fallback={<AuthLayout title="Invitation" description="Chargement…">{null}</AuthLayout>}>
      <InvitationContent />
    </Suspense>
  )
}
