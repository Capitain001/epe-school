import { useState } from 'react'
import { buttonClass, Field, FormError, inputClass, Page } from '../ui.tsx'

const MIN_LENGTH = 8

type Props = {
  /** Renvoie un message d'erreur, ou null si le mot de passe a été changé. */
  onSubmit: (newPassword: string) => Promise<string | null>
  onCancel: () => void
}

/** Première connexion : le mot de passe donné par l'école doit être remplacé avant d'aller plus loin. */
export function ChangePasswordScreen({ onSubmit, onCancel }: Props) {
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const next = String(form.get('next'))
    if (next.length < MIN_LENGTH) return setError(`Au moins ${MIN_LENGTH} caractères`)
    if (next !== String(form.get('confirm'))) return setError('Les deux mots de passe ne correspondent pas')
    setPending(true)
    setError(null)
    const failure = await onSubmit(next)
    if (failure) {
      setPending(false)
      setError(failure)
    }
  }

  return (
    <Page title="Choisissez votre mot de passe">
      <form onSubmit={submit} className="max-w-sm space-y-4">
        <p className="text-sm text-[var(--muted)]">
          Le mot de passe reçu de l’école est provisoire. Choisissez-en un nouveau, que vous seul connaissez.
        </p>
        <Field label="Nouveau mot de passe">
          <input className={inputClass} name="next" type="password" minLength={MIN_LENGTH} autoComplete="new-password" required autoFocus />
        </Field>
        <Field label="Confirmer">
          <input className={inputClass} name="confirm" type="password" autoComplete="new-password" required />
        </Field>
        <FormError message={error} />
        <div className="flex items-center gap-4">
          <button className={buttonClass} disabled={pending} type="submit">
            Enregistrer
          </button>
          <button className="text-sm text-[var(--muted)] underline-offset-2 hover:underline" type="button" onClick={onCancel}>
            Annuler
          </button>
        </div>
      </form>
    </Page>
  )
}
