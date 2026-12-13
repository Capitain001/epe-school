import { useState } from 'react'
import { normalizeHubUrl } from '../lib/session'
import { buttonClass, Field, FormError, inputClass, Page } from '../ui'

export function HubScreen({ initial, onSelect }: { initial: string; onSelect: (hubUrl: string) => void }) {
  const [url, setUrl] = useState(initial)
  const [error, setError] = useState<string | null>(null)

  function submit(event: React.FormEvent) {
    event.preventDefault()
    const hubUrl = normalizeHubUrl(url)
    try {
      new URL(hubUrl)
    } catch {
      return setError('Adresse invalide')
    }
    onSelect(hubUrl)
  }

  return (
    <Page title="Connexion au serveur">
      <form onSubmit={submit} className="max-w-sm space-y-4">
        <Field label="Adresse du serveur de l’école">
          <input className={inputClass} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="192.168.1.10:3000" autoFocus />
        </Field>
        <FormError message={error} />
        <button className={buttonClass} type="submit">Continuer</button>
      </form>
    </Page>
  )
}
