'use client'
import { useState } from 'react'
import { createInvitationLink } from '@/client/auth/authRequests'
import { readFormFields } from '@/client/auth/readFormFields'
import { shareInvitationLink } from '@/client/auth/shareInvitationLink'
import { TextField } from '@/components/auth/FormFields'
import { useSubmitAction } from '@/components/auth/useSubmitAction'
import { webApiFetch } from '@/components/auth/webApiFetch'
import styles from '@/components/auth/auth.module.css'

const SHARE_RESULT_LABELS = { shared: 'Lien partagé', copied: 'Lien copié', cancelled: '' }

export default function InviteMemberPage() {
  const [url, setUrl] = useState<string | null>(null)
  const [shareMessage, setShareMessage] = useState('')
  const { error, isPending, run, submit } = useSubmitAction()

  const invite = submit(async (form) => {
    setUrl(null)
    setShareMessage('')
    const result = await createInvitationLink(webApiFetch, readFormFields(form, ['email', 'role']))
    setUrl(result.url)
  })

  const share = (link: string) =>
    run(async () => {
      const result = await shareInvitationLink(link, {
        share: navigator.share?.bind(navigator),
        copy: (text) => navigator.clipboard.writeText(text),
      })
      setShareMessage(SHARE_RESULT_LABELS[result])
    })

  return (
    <main className={styles.page}>
      <h1>Inviter un membre</h1>
      <form className={styles.form} onSubmit={invite}>
        <TextField label="Email" name="email" type="email" />
        <label>
          Rôle
          <select name="role" defaultValue="TEACHER">
            <option value="TEACHER">Enseignant</option>
            <option value="PERSONNEL">Personnel administratif</option>
            <option value="DIRECTOR">Direction</option>
            <option value="ADMIN">Administrateur</option>
          </select>
        </label>
        <button disabled={isPending}>Créer le lien</button>
      </form>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {url && (
        <div className={styles.form}>
          <input readOnly value={url} aria-label="Lien d’invitation" />
          <button type="button" onClick={() => share(url)}>Partager</button>
          <p role="status">{shareMessage}</p>
        </div>
      )}
    </main>
  )
}
