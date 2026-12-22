import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  Badge,
  buttonClass,
  FormError,
  Icon,
  inputClass,
  linkButtonClass,
  LoadingList,
  OfflineNotice,
  secondaryButtonClass,
  toast,
} from '@epe/ui'
import { NetworkError } from '@epe/rpc'
import { fetchCloudLinkStatus, submitCloudEnrollmentCode } from '../../lib/cloudLink'
import {
  describeCloudLinkStatus,
  formatEnrollmentCodeInput,
  type CloudLinkStatus,
} from '../../lib/cloudLinkView'
import { formatDateTime } from '../../lib/format'
import { failureMessage } from '../../lib/useApiData'

export function CloudSyncSection() {
  const [status, setStatus] = useState<CloudLinkStatus | null>(null)
  const [forbidden, setForbidden] = useState(false)
  const [loading, setLoading] = useState(true)
  const [offline, setOffline] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [code, setCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showReconnect, setShowReconnect] = useState(false)
  const [enrolledShortCode, setEnrolledShortCode] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    setOffline(false)
    try {
      const result = await fetchCloudLinkStatus()
      if (result.kind === 'forbidden') {
        setForbidden(true)
        setStatus(null)
      } else {
        setForbidden(false)
        setStatus(result.status)
      }
    } catch (err) {
      if (err instanceof NetworkError) setOffline(true)
      else setError(failureMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function handleCopyShortCode(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      toast('Empreinte copiée')
    } catch {
      toast('Impossible de copier dans le presse-papiers')
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const res = await submitCloudEnrollmentCode(code)
      setCode('')
      setShowReconnect(false)
      setEnrolledShortCode(res.shortCode || status?.shortCode || null)
      toast('Demande envoyée au portail cloud')
      await load()
    } catch (err) {
      setError(failureMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (forbidden) {
    return (
      <p className="text-sm text-[var(--muted)]">
        La configuration du lien cloud est réservée aux administrateurs de l’école.
      </p>
    )
  }

  if (loading && !status) {
    return <LoadingList rows={3} />
  }

  if (offline && !status) {
    return <OfflineNotice onRetry={() => void load()} />
  }

  if (!status) {
    return (
      <div className="space-y-3">
        <FormError message={error} />
        <button type="button" className={secondaryButtonClass} onClick={() => void load()}>
          Réessayer
        </button>
      </div>
    )
  }

  const summary = describeCloudLinkStatus(status)
  const needsForm = status.configured && (!status.linked || status.authPaused || showReconnect)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Badge tone={summary.tone}>{summary.label}</Badge>
          {status.lastAckAt && (
            <span className="text-xs tabular-nums text-[var(--muted)]">
              Dernière synchro : {formatDateTime(status.lastAckAt)}
            </span>
          )}
        </div>
        <button
          type="button"
          className={linkButtonClass}
          onClick={() => void load()}
          disabled={loading}
        >
          <span className="inline-flex items-center gap-1.5">
            <Icon name="refresh" size={13} />
            Actualiser
          </span>
        </button>
      </div>

      <p className="max-w-2xl text-sm text-[var(--muted)]">{summary.hint}</p>

      <FormError message={error} />

      {enrolledShortCode && (
        <div className="rounded-xs border border-[var(--border)] bg-[var(--surface-hover)] p-3 text-sm">
          Demande enregistrée. Confirmez l’empreinte{' '}
          <span className="font-mono font-semibold tabular-nums">{enrolledShortCode}</span> dans{' '}
          <span className="font-medium">Administration → Postes locaux</span> sur le portail cloud pour activer la réplication.
        </div>
      )}

      <dl className="grid max-w-2xl grid-cols-1 gap-x-6 gap-y-2 border-t border-[var(--border)] pt-4 text-sm sm:grid-cols-[12rem_1fr]">
        <dt className="text-[var(--muted)]">Empreinte de ce poste</dt>
        <dd className="flex items-center gap-2">
          <span className="font-mono font-medium tabular-nums">{status.shortCode}</span>
          <button
            type="button"
            className={linkButtonClass}
            onClick={() => void handleCopyShortCode(status.shortCode)}
            aria-label="Copier l’empreinte de ce poste"
          >
            <span className="inline-flex items-center gap-1 text-xs">
              <Icon name="copy" size={12} /> Copier
            </span>
          </button>
        </dd>

        <dt className="text-[var(--muted)]">Identifiant du poste</dt>
        <dd className="font-mono text-xs text-[var(--muted)]">{status.hubId}</dd>

        {status.configured && status.cloudUrl && (
          <>
            <dt className="text-[var(--muted)]">Portail cloud</dt>
            <dd className="break-all">{status.cloudUrl}</dd>
          </>
        )}

        {status.linked && (
          <>
            <dt className="text-[var(--muted)]">Dernier repère envoyé</dt>
            <dd className="tabular-nums">
              {status.lastReplicatedSeq > 0 ? `#${status.lastReplicatedSeq}` : 'Aucun lot accusé'}
            </dd>
          </>
        )}
      </dl>

      {needsForm && (
        <form onSubmit={(e) => void handleSubmit(e)} className="max-w-md space-y-3 border-t border-[var(--border)] pt-4">
          <div className="space-y-1.5">
            <label htmlFor="cloud-enrollment-code" className="block text-sm font-medium">
              Code d’enrôlement (valide 15 min)
            </label>
            <input
              id="cloud-enrollment-code"
              type="text"
              autoComplete="off"
              spellCheck={false}
              placeholder="XXXX-XXXX-XXXX-XXXX"
              value={code}
              onChange={(e) => setCode(formatEnrollmentCodeInput(e.target.value))}
              className={`${inputClass} font-mono tracking-wider`}
              disabled={submitting}
            />
          </div>
          <div className="flex items-center gap-3">
            <button type="submit" className={buttonClass} disabled={submitting || code.length < 8}>
              {submitting ? 'Envoi en cours…' : 'Relier ce poste au cloud'}
            </button>
            {showReconnect && (
              <button type="button" className={linkButtonClass} onClick={() => setShowReconnect(false)}>
                Annuler
              </button>
            )}
          </div>
        </form>
      )}

      {status.configured && status.linked && !status.authPaused && !showReconnect && (
        <div className="pt-1">
          <button type="button" className={linkButtonClass} onClick={() => setShowReconnect(true)}>
            Saisir un nouveau code d’enrôlement
          </button>
        </div>
      )}
    </div>
  )
}
