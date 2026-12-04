'use client'
import { useRouter } from 'next/navigation'
import { registerSchool, selectActiveSchool, signInWithEmail } from '@/client/auth/authRequests'
import { readFormFields } from '@/client/auth/readFormFields'
import { AccountNameFields, TextField } from '@/components/auth/FormFields'
import { useSubmitAction } from '@/components/auth/useSubmitAction'
import { webApiFetch } from '@/components/auth/webApiFetch'
import styles from '@/components/auth/auth.module.css'

export default function RegisterSchoolPage() {
  const router = useRouter()
  const { error, isPending, submit } = useSubmitAction()

  const register = submit(async (form) => {
    const account = readFormFields(form, ['email', 'password', 'firstName', 'lastName'])
    const { schoolName, type, country } = readFormFields(form, ['schoolName', 'type', 'country'])
    const { schoolId } = await registerSchool(webApiFetch, { account, school: { name: schoolName, type, country } })
    await signInWithEmail(webApiFetch, { email: account.email, password: account.password })
    await selectActiveSchool(webApiFetch, schoolId)
    router.push('/')
  })

  return (
    <main className={styles.page}>
      <h1>Créer votre école</h1>
      <form className={styles.form} onSubmit={register}>
        <TextField label="Nom de l’école" name="schoolName" />
        <label>
          Type
          <select name="type" defaultValue="PRIVE">
            <option value="PRIVE">Privée</option>
            <option value="PUBLIC">Publique</option>
            <option value="CONFESSIONNEL">Confessionnelle</option>
          </select>
        </label>
        <label>
          Pays
          <select name="country" defaultValue="TG">
            <option value="TG">Togo</option>
            <option value="BJ">Bénin</option>
            <option value="CI">Côte d’Ivoire</option>
          </select>
        </label>
        <AccountNameFields />
        <TextField label="Email" name="email" type="email" autoComplete="email" />
        <TextField label="Mot de passe" name="password" type="password" minLength={8} autoComplete="new-password" />
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <button disabled={isPending}>Créer l’école</button>
      </form>
      <a href="/login">J’ai déjà un compte</a>
    </main>
  )
}
