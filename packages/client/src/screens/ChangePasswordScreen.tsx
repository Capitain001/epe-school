import { useState } from 'react'
import { AuthPage, buttonClass, Field, FormError, linkButtonClass, PasswordInput, Spinner } from '../ui.tsx'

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
    <AuthPage
      title="Choisissez votre mot de passe"
      subtitle="Le mot de passe reçu de l’école est provisoire. Choisissez-en un nouveau, que vous seul connaissez."
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label={`Nouveau mot de passe (${MIN_LENGTH} caractères minimum)`}>
          <PasswordInput name="next" minLength={MIN_LENGTH} autoComplete="new-password" required autoFocus />
        </Field>
        <Field label="Confirmer">
          <PasswordInput name="confirm" autoComplete="new-password" required />
        </Field>
        <FormError message={error} />
        <div className="flex items-center gap-4">
          <button className={buttonClass} disabled={pending} type="submit">
            {pending && <Spinner size={14} />}
            Enregistrer
          </button>
          <button className={linkButtonClass} type="button" onClick={onCancel}>
            Annuler
          </button>
        </div>
      </form>
    </AuthPage>
  )
}
