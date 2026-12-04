'use client'

import { useState } from 'react'
import { createInvitationRequest, type InvitableRole } from '@/client/auth/authRequests'
import { Field, FormError } from '@/components/auth/Field'

const ROLES: { value: InvitableRole; label: string }[] = [
  { value: 'TEACHER', label: 'Enseignant' },
  { value: 'PERSONNEL', label: 'Personnel administratif' },
  { value: 'DIRECTOR', label: 'Directeur' },
  { value: 'ADMIN', label: 'Administrateur' },
]
const buttonClass =
  'inline-flex h-10 items-center justify-center rounded-xs border border-border bg-background px-4 text-sm font-medium text-foreground disabled:pointer-events-none disabled:opacity-50'
const primaryButtonClass =
  'inline-flex h-10 items-center justify-center rounded-xs bg-foreground px-4 text-sm font-medium text-background disabled:pointer-events-none disabled:opacity-50'
const selectClass =
  'h-10 w-full rounded-xs border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring'

export default function InviteMemberPage() {
  const [role, setRole] = useState<InvitableRole>('TEACHER')
  const [link, setLink] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [copied, setCopied] = useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = String(new FormData(event.currentTarget).get('email')).trim().toLowerCase()
    setPending(true)
    setError(null)
    setLink(null)
    const result = await createInvitationRequest({ email: value, role })
    setPending(false)
    if ('error' in result) {
      setError(result.error)
      return
    }
    setEmail(value)
    setLink(result.data.url)
  }

  async function copy() {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Impossible de copier le lien. Sélectionnez-le manuellement.')
    }
  }

  async function share() {
    if (!link) return
    if (!navigator.share) {
      setError('Le partage n’est pas disponible sur cet appareil.')
      return
    }
    try {
      await navigator.share({ title: 'Invitation', text: 'Rejoignez notre établissement :', url: link })
    } catch (shareError) {
      if (!(shareError instanceof DOMException && shareError.name === 'AbortError')) {
        setError('Impossible de partager le lien.')
      }
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-6 py-12">
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">Inviter un membre</h1>
      <p className="mt-2 text-sm text-muted-foreground">Le lien est valable 7 jours et ne sert qu’une fois.</p>
      <form onSubmit={onSubmit} className="mt-8 grid gap-5">
        <Field id="email" label="Email" type="email" autoComplete="email" required />
        <div className="grid gap-2">
          <label htmlFor="role" className="text-sm font-medium text-foreground">Rôle</label>
          <select id="role" className={selectClass} value={role} onChange={(event) => setRole(event.target.value as InvitableRole)}>
            {ROLES.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </div>
        <FormError message={error} />
        <button type="submit" className={primaryButtonClass} disabled={pending}>
          {pending ? 'Création…' : 'Créer le lien'}
        </button>
      </form>
      {link ? (
        <section className="mt-10 grid gap-4 border-t border-border pt-6" aria-live="polite">
          <p className="text-sm text-muted-foreground">Lien d’invitation pour {email}</p>
          <input
            readOnly
            value={link}
            onFocus={(event) => event.currentTarget.select()}
            aria-label="Lien d’invitation"
            className="h-10 w-full rounded-xs border border-border bg-background px-3 text-sm text-foreground"
          />
          <div className="flex gap-3">
            <button type="button" onClick={() => void copy()} className={buttonClass}>{copied ? 'Copié' : 'Copier'}</button>
            <button type="button" onClick={() => void share()} className={buttonClass}>Partager</button>
          </div>
        </section>
      ) : null}
    </main>
  )
}
