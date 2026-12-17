import { useState } from 'react'
import { hubUrlOf, inTauri, useDiscoveredHubs } from '../discovery.ts'
import { normalizeHubUrl } from '../session.ts'
import { AuthPage, Banner, buttonClass, Field, FormError, Icon, inputClass, linkButtonClass, secondaryButtonClass, Spinner } from '../ui.tsx'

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
    <AuthPage title="Serveur de l’école" subtitle="Choisissez le serveur auquel cet appareil se connecte.">
      <div className="space-y-8">
        {inTauri && onStartLocalHub && (
          <section className="space-y-2">
            <button className={`${buttonClass} w-full`} onClick={startHere} disabled={starting}>
              {starting ? <Spinner size={14} /> : <Icon name="server" />}
              {starting ? 'Démarrage…' : 'Démarrer le serveur ici'}
            </button>
            <p className="text-xs text-[var(--muted)]">L’école se gère depuis cet appareil ; les autres s’y connectent par le réseau local.</p>
          </section>
        )}

        {inTauri && (
          <section className="space-y-2">
            <h2 className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
              Sur le réseau
              {hubs.length === 0 && !discoveryError && <Spinner size={12} />}
            </h2>
            {hubs.length === 0 && !discoveryError && <p className="text-sm text-[var(--muted)]">Recherche d’un serveur…</p>}
            {discoveryError && <Banner tone="warning">{discoveryError}</Banner>}
            {hubs.length > 0 && (
              <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
                {hubs.map((hub) => (
                  <li key={hub.hub}>
                    <button
                      className="flex w-full items-center gap-3 py-2.5 text-left text-sm transition hover:bg-[var(--surface)]"
                      onClick={() => onSelect(hubUrlOf(hub))}
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xs bg-[var(--success-soft)] text-[var(--success)]">
                        <Icon name="wifi" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{hub.name}</span>
                        <span className="block text-xs text-[var(--muted)]">{hub.host}</span>
                      </span>
                      <Icon name="chevronRight" className="text-[var(--muted)]" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section className="space-y-3">
          {manual ? (
            <form onSubmit={submit} className="space-y-3">
              <Field label="Adresse du serveur">
                <input className={inputClass} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="192.168.1.10:3210" autoFocus />
              </Field>
              <button className={secondaryButtonClass} type="submit">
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
    </AuthPage>
  )
}
