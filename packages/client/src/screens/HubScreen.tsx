import { useState } from 'react'
import { hubUrlOf, inTauri, useDiscoveredHubs } from '../discovery.ts'
import { normalizeHubUrl } from '../session.ts'
import { buttonClass, Field, FormError, inputClass, linkButtonClass, Page } from '../ui.tsx'

export function HubScreen({
  initial,
  onSelect,
  onStartLocalHub,
}: {
  initial: string
  onSelect: (hubUrl: string, local?: boolean) => void
  /** Fourni par la seule application capable d'héberger le serveur. */
  onStartLocalHub?: () => Promise<{ url: string }>
}) {
  const { hubs, error: discoveryError } = useDiscoveredHubs()
  const [url, setUrl] = useState(initial)
  const [manual, setManual] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)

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

  async function startHere() {
    if (!onStartLocalHub) return
    setError(null)
    setStarting(true)
    try {
      const hub = await onStartLocalHub()
      onSelect(hub.url, true)
    } catch (e) {
      setError(String(e))
      setStarting(false)
    }
  }

  return (
    <Page title="Serveur de l’école">
      <div className="max-w-md space-y-8">
        {inTauri && (
          <section className="space-y-2">
            <h2 className="text-sm text-[var(--muted)]">Sur le réseau</h2>
            {hubs.length === 0 && !discoveryError && <p className="text-sm text-[var(--muted)]">Recherche…</p>}
            {discoveryError && <p className="text-sm text-[var(--muted)]">{discoveryError}</p>}
            <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
              {hubs.map((hub) => (
                <li key={hub.hub} className="flex items-center justify-between py-2.5 text-sm">
                  <span>
                    {hub.name}
                    <span className="ml-2 text-[var(--muted)]">{hub.host}</span>
                  </span>
                  <button className={linkButtonClass} onClick={() => onSelect(hubUrlOf(hub))}>
                    Choisir
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {inTauri && onStartLocalHub && (
          <section className="space-y-2">
            <h2 className="text-sm text-[var(--muted)]">Cet appareil</h2>
            <button className={buttonClass} onClick={startHere} disabled={starting}>
              {starting ? 'Démarrage…' : 'Démarrer le serveur ici'}
            </button>
          </section>
        )}

        <section className="space-y-3">
          {manual ? (
            <form onSubmit={submit} className="space-y-3">
              <Field label="Adresse du serveur">
                <input className={inputClass} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="192.168.1.10:3210" autoFocus />
              </Field>
              <button className={buttonClass} type="submit">
                Continuer
              </button>
            </form>
          ) : (
            <button className={linkButtonClass} onClick={() => setManual(true)}>
              Saisir une adresse
            </button>
          )}
        </section>

        <FormError message={error} />
      </div>
    </Page>
  )
}
