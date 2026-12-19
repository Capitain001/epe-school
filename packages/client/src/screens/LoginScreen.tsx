import { useState } from 'react'
import { changePassword, getSchools, setActiveSchool, signIn, type School, type SignedInAccount } from '../auth.ts'
import { ChangePasswordScreen } from './ChangePasswordScreen.tsx'
import { AuthPage, buttonClass, Field, FormError, Icon, inputClass, linkButtonClass, PasswordInput, Spinner } from '@epe/ui'

type Props = {
  hubUrl: string
  onChangeHub: () => void
  onReady: (account: SignedInAccount, schoolId: string, schoolName?: string) => void
  /** Ouvre le parcours d'inscription Web (affiché uniquement dans l'app école). */
  onOpenSignup?: () => void
  /** Nom de l'application, annoncé au serveur avec l'appareil (visible par l'école). */
  appName: string
}

export function LoginScreen({ hubUrl, onChangeHub, onReady, onOpenSignup, appName }: Props) {
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [auth, setAuth] = useState<{ account: SignedInAccount; schools: School[] } | null>(null)
  // Première connexion : le jeton existe mais ne sert à rien tant que le mot de passe n'a pas été changé.
  const [pendingChange, setPendingChange] = useState<{ account: SignedInAccount; currentPassword: string } | null>(null)

  async function activate(account: SignedInAccount, school: School) {
    const res = await setActiveSchool(hubUrl, account.token, school.id)
    if ('error' in res) return setError(res.error)
    onReady(account, school.id, school.name)
  }

  async function chooseSchool(account: SignedInAccount) {
    const schools = await getSchools(hubUrl, account.token)
    if ('error' in schools) return setError(schools.error)
    if (schools.data.length === 0) return setError('Aucune école associée à ce compte')
    if (schools.data.length === 1) return activate(account, schools.data[0]!)
    setAuth({ account, schools: schools.data })
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const password = String(form.get('password'))
    setPending(true)
    setError(null)
    const login = await signIn(hubUrl, String(form.get('email')), password, appName)
    if ('error' in login) {
      setPending(false)
      return setError(login.error)
    }
    const { mustChangePassword, ...account } = login.data
    if (mustChangePassword) {
      setPending(false)
      return setPendingChange({ account, currentPassword: password })
    }
    await chooseSchool(account)
    setPending(false)
  }

  if (pendingChange) {
    return (
      <ChangePasswordScreen
        onCancel={() => setPendingChange(null)}
        onSubmit={async (next) => {
          const res = await changePassword(hubUrl, pendingChange.account.token, pendingChange.currentPassword, next)
          if ('error' in res) return res.error
          setPendingChange(null)
          await chooseSchool(pendingChange.account)
          return null
        }}
      />
    )
  }

  if (auth) {
    return (
      <AuthPage title="Choisir l’école" subtitle="Ce compte est rattaché à plusieurs écoles.">
        <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
          {auth.schools.map((school) => (
            <li key={school.id}>
              <button
                className="flex w-full items-center justify-between px-1 py-3 text-left text-sm font-medium transition hover:bg-[var(--surface)]"
                onClick={() => activate(auth.account, school)}
              >
                {school.name}
                <Icon name="chevronRight" className="text-[var(--muted)]" />
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-3"><FormError message={error} /></div>
      </AuthPage>
    )
  }

  return (
    <AuthPage
      title="Connexion"
      subtitle={`Espace ${appName.toLowerCase()} de votre école.`}
      actions={
        <button className={`${linkButtonClass} inline-flex items-center gap-1.5`} onClick={onChangeHub} title="Changer de serveur">
          <Icon name="server" size={14} />
          {hubUrl.replace(/^https?:\/\//, '')}
        </button>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email"><input className={inputClass} name="email" type="email" autoComplete="username" required autoFocus /></Field>
        <Field label="Mot de passe"><PasswordInput name="password" autoComplete="current-password" required /></Field>
        <FormError message={error} />
        <button className={`${buttonClass} w-full`} disabled={pending} type="submit">
          {pending && <Spinner size={14} />}
          Se connecter
        </button>
        {onOpenSignup && (
          <p className="pt-2 text-center text-xs text-[var(--muted)]">
            Pas encore d’établissement ?{' '}
            <button
              type="button"
              onClick={onOpenSignup}
              className="font-medium text-[var(--fg)] underline underline-offset-4 hover:opacity-80"
            >
              Créer un compte
            </button>
          </p>
        )}
      </form>
    </AuthPage>
  )
}
