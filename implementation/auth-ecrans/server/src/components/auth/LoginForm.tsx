'use client'
import { useState } from 'react'
import type { ApiFetch } from '@/client/auth/createApiFetch'
import { getMySchools, selectActiveSchool, signInWithEmail } from '@/client/auth/authRequests'
import { readFormFields } from '@/client/auth/readFormFields'
import { TextField } from './FormFields'
import { useSubmitAction } from './useSubmitAction'
import styles from './auth.module.css'

type Props = {
  apiFetch: ApiFetch
  onToken?: (token: string) => Promise<void> // mobile : stockage sécurisé
  onSchoolSelected: (schoolId: string) => void
}

export function LoginForm({ apiFetch, onToken, onSchoolSelected }: Props) {
  const [schools, setSchools] = useState<{ id: string; name: string }[] | null>(null)
  const { error, isPending, run, submit } = useSubmitAction()

  async function chooseSchool(schoolId: string) {
    await selectActiveSchool(apiFetch, schoolId)
    onSchoolSelected(schoolId)
  }

  const login = submit(async (form) => {
    const { token } = await signInWithEmail(apiFetch, readFormFields(form, ['email', 'password']))
    if (token) await onToken?.(token)
    const found = await getMySchools(apiFetch)
    if (found.length === 1) await chooseSchool(found[0]!.id)
    else setSchools(found)
  })

  if (schools) {
    return (
      <div className={styles.form}>
        {schools.length === 0 && <p>Aucune école n’est rattachée à ce compte.</p>}
        {schools.map((school) => (
          <button key={school.id} disabled={isPending} onClick={() => run(() => chooseSchool(school.id))}>
            {school.name}
          </button>
        ))}
        {error && <p role="alert" className={styles.error}>{error}</p>}
      </div>
    )
  }

  return (
    <form className={styles.form} onSubmit={login}>
      <TextField label="Email" name="email" type="email" autoComplete="email" />
      <TextField label="Mot de passe" name="password" type="password" autoComplete="current-password" />
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <button disabled={isPending}>Se connecter</button>
    </form>
  )
}
