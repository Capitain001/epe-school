'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { authClient } from '@/lib/auth-client'
import { AuthLayout } from '@/components/auth/AuthLayout'
import { Field, FormError } from '@/components/auth/Field'

const buttonClass =
  'inline-flex h-10 items-center justify-center rounded-xs bg-foreground px-4 text-sm font-medium text-background disabled:pointer-events-none disabled:opacity-50'

/** Première connexion : le mot de passe donné par l'école doit être remplacé. */
export default function ChangePasswordPage() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const next = String(form.get('newPassword'))
    if (next !== String(form.get('confirm'))) return setError('Les deux mots de passe ne correspondent pas')

    setPending(true)
    setError(null)
    const response = await fetch('/api/session/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword: String(form.get('currentPassword')), newPassword: next }),
    })
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null
      setError(response.status === 401 ? 'Session expirée : reconnectez-vous.' : (body?.error ?? 'Changement refusé'))
      setPending(false)
      return
    }
    // Reconnexion avec le nouveau mot de passe : choix de l'école et suivi de connexion comme d'habitude.
    await authClient.signOut()
    router.replace('/login?changed=1')
  }

  return (
    <AuthLayout title="Choisissez votre mot de passe" description="Le mot de passe reçu de l’école est provisoire.">
      <form onSubmit={onSubmit} className="grid gap-5">
        <Field id="currentPassword" label="Mot de passe actuel" type="password" autoComplete="current-password" required />
        <Field id="newPassword" label="Nouveau mot de passe" type="password" autoComplete="new-password" minLength={8} required />
        <Field id="confirm" label="Confirmer" type="password" autoComplete="new-password" required />
        <FormError message={error} />
        <button type="submit" className={buttonClass} disabled={pending}>
          {pending ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </form>
    </AuthLayout>
  )
}
