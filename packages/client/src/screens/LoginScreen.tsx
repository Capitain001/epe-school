import { useState } from 'react'
import { changePassword, getSchools, setActiveSchool, signIn, type School, type SignedInAccount } from '../auth.ts'
import { ChangePasswordScreen } from './ChangePasswordScreen.tsx'
import { buttonClass, Field, FormError, inputClass, linkButtonClass, Page } from '../ui.tsx'

type Props = {
  hubUrl: string
  onChangeHub: () => void
  onReady: (account: SignedInAccount, schoolId: string) => void
  /** Nom de l'application, annoncé au serveur avec l'appareil (visible par l'école). */
  appName: string
}

export function LoginScreen({ hubUrl, onChangeHub, onReady, appName }: Props) {
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [auth, setAuth] = useState<{ account: SignedInAccount; schools: School[] } | null>(null)
  // Première connexion : le jeton existe mais ne sert à rien tant que le mot de passe n'a pas été changé.
  const [pendingChange, setPendingChange] = useState<{ account: SignedInAccount; currentPassword: string } | null>(null)

  async function activate(account: SignedInAccount, schoolId: string) {
    const res = await setActiveSchool(hubUrl, account.token, schoolId)
    if ('error' in res) return setError(res.error)
    onReady(account, schoolId)
  }

  async function chooseSchool(account: SignedInAccount) {
    const schools = await getSchools(hubUrl, account.token)
    if ('error' in schools) return setError(schools.error)
    if (schools.data.length === 0) return setError('Aucune école associée à ce compte')
    if (schools.data.length === 1) return activate(account, schools.data[0]!.id)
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
      <Page title="Choisir l’école">
        <ul className="max-w-sm divide-y divide-[var(--border)] border-y border-[var(--border)]">
          {auth.schools.map((school) => (
            <li key={school.id}>
              <button className="w-full px-1 py-3 text-left text-sm hover:underline" onClick={() => activate(auth.account, school.id)}>
                {school.name}
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-3"><FormError message={error} /></div>
      </Page>
    )
  }

  return (
    <Page
      title="Connexion"
      actions={<button className={linkButtonClass} onClick={onChangeHub}>{hubUrl}</button>}
    >
      <form onSubmit={submit} className="max-w-sm space-y-4">
        <Field label="Email"><input className={inputClass} name="email" type="email" required autoFocus /></Field>
        <Field label="Mot de passe"><input className={inputClass} name="password" type="password" required /></Field>
        <FormError message={error} />
        <button className={buttonClass} disabled={pending} type="submit">Se connecter</button>
      </form>
    </Page>
  )
}
