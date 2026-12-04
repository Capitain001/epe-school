'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  acceptInvitation, getInvitationPreview, selectActiveSchool, signInWithEmail, signOutCurrentSession,
  type InvitationPreview,
} from '@/client/auth/authRequests'
import { readFormFields } from '@/client/auth/readFormFields'
import { AccountNameFields, TextField } from '@/components/auth/FormFields'
import { useSubmitAction } from '@/components/auth/useSubmitAction'
import { webApiFetch } from '@/components/auth/webApiFetch'
import styles from '@/components/auth/auth.module.css'

export function AcceptInvitation({ token }: { token: string }) {
  const router = useRouter()
  const [invitation, setInvitation] = useState<InvitationPreview | null>(null)
  const [hasAccount, setHasAccount] = useState(false)
  const loading = useSubmitAction()
  const { error, isPending, run, submit } = useSubmitAction()

  useEffect(() => {
    void loading.run(async () => setInvitation(await getInvitationPreview(webApiFetch, token)))
  }, [token])

  const accept = submit(async (form) => {
    const email = invitation!.email
    const { password, firstName, lastName } = readFormFields(form, ['password', 'firstName', 'lastName'])
    // Compte existant : se connecter puis accepter. Nouveau compte : l'inverse.
    if (hasAccount) await signInWithEmail(webApiFetch, { email, password })
    const { schoolId } = await acceptInvitation(webApiFetch, token, hasAccount ? {} : { password, firstName, lastName })
    if (!hasAccount) await signInWithEmail(webApiFetch, { email, password })
    await selectActiveSchool(webApiFetch, schoolId)
    router.push('/')
  })

  if (!invitation) return <p>{loading.error ?? 'Chargement…'}</p>

  return (
    <>
      <h1>Rejoindre {invitation.schoolName}</h1>
      <p>{invitation.email}</p>
      <form className={styles.form} onSubmit={accept}>
        {!hasAccount && <AccountNameFields />}
        <TextField label="Mot de passe" name="password" type="password" minLength={8} />
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <button disabled={isPending}>Accepter l’invitation</button>
      </form>
      <button type="button" onClick={() => setHasAccount(!hasAccount)}>
        {hasAccount ? 'Créer un nouveau compte' : 'J’ai déjà un compte'}
      </button>
      {/* Un autre compte connecté dans ce navigateur bloque l'acceptation */}
      <button type="button" onClick={() => run(() => signOutCurrentSession(webApiFetch))}>
        Déconnecter le compte actuel
      </button>
    </>
  )
}
