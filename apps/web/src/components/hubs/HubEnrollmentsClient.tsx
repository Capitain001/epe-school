'use client'

import { Check, Copy, KeyRound, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import {
  BUTTON_OUTLINE,
  BUTTON_PRIMARY,
  EmptyState,
  PageHeader,
  Section,
  Table,
  Td,
  Th,
} from '@/components/app/ui'
import {
  describeHubEnrollmentStatus,
  formatFrenchDateTime,
  statusBadgeClass,
  type HubEnrollmentStatusValue,
} from '@/client/hubs/hubUiHelpers'

export interface HubEnrollmentRow {
  id: string
  hubId: string
  shortCode: string
  status: HubEnrollmentStatusValue
  enrolledAt: string
  lastSeenAt: string | null
  revokedAt: string | null
}

type IssuedCode = { code: string; expiresAt: string }

export default function HubEnrollmentsClient({ initialRows }: { initialRows: HubEnrollmentRow[] }) {
  const [rows, setRows] = useState<HubEnrollmentRow[]>(initialRows)
  const [issued, setIssued] = useState<IssuedCode | null>(null)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [busyHubId, setBusyHubId] = useState<string | null>(null)
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  async function refresh() {
    setError(null)
    setBusy(true)
    try {
      const response = await fetch('/api/hub/enrollments', { cache: 'no-store' })
      const payload = (await response.json().catch(() => null)) as
        | { enrollments?: HubEnrollmentRow[]; error?: string }
        | null
      if (!response.ok || !payload?.enrollments) {
        setError(payload?.error ?? 'Impossible d’actualiser la liste des postes.')
        return
      }
      setRows(payload.enrollments)
    } catch {
      setError('Connexion au serveur interrompue.')
    } finally {
      setBusy(false)
    }
  }

  async function handleGenerateCode() {
    setError(null)
    setFeedback(null)
    setCopied(false)
    setBusy(true)
    try {
      const response = await fetch('/api/hub/enrollments', { method: 'POST' })
      const payload = (await response.json().catch(() => null)) as
        | { code?: string; expiresAt?: string; error?: string }
        | null
      if (!response.ok || !payload?.code || !payload?.expiresAt) {
        setError(payload?.error ?? 'Impossible de générer le code d’enrôlement.')
        return
      }
      setIssued({ code: payload.code, expiresAt: payload.expiresAt })
    } catch {
      setError('Connexion au serveur interrompue.')
    } finally {
      setBusy(false)
    }
  }

  async function handleCopyCode(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      setError('Impossible de copier dans le presse-papiers.')
    }
  }

  async function handleAction(hubId: string, action: 'ACTIVATE' | 'REVOKE') {
    setError(null)
    setFeedback(null)
    setBusyHubId(hubId)
    try {
      const response = await fetch('/api/hub/enrollments', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ hubId, action }),
      })
      const payload = (await response.json().catch(() => null)) as { error?: string } | null
      if (!response.ok) {
        setError(payload?.error ?? 'L’opération a été refusée.')
        return
      }
      setConfirmRevokeId(null)
      setFeedback(action === 'ACTIVATE' ? 'Poste activé. La synchronisation peut démarrer.' : 'Poste révoqué. Ses prochains envois seront refusés.')
      await refresh()
    } catch {
      setError('Connexion au serveur interrompue.')
    } finally {
      setBusyHubId(null)
    }
  }

  const activeCount = rows.filter((r) => r.status === 'ACTIVE').length

  return (
    <div>
      <PageHeader
        title="Postes locaux (hubs)"
        description="Autorisez le poste serveur de l’école à répliquer ses données vers ce portail cloud. Un seul poste peut être actif par école."
        actions={
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={busy}
              className={BUTTON_OUTLINE}
            >
              <RefreshCw aria-hidden className="size-4" />
              Actualiser
            </button>
            <button
              type="button"
              onClick={() => void handleGenerateCode()}
              disabled={busy}
              className={BUTTON_PRIMARY}
            >
              <KeyRound aria-hidden className="size-4" />
              Générer un code
            </button>
          </div>
        }
      />

      {error && (
        <div role="alert" className="mt-5 rounded-xs border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {feedback && (
        <div role="status" className="mt-5 rounded-xs border border-border bg-muted/50 px-4 py-3 text-sm text-foreground">
          {feedback}
        </div>
      )}

      {issued && (
        <section aria-label="Code d’enrôlement généré" className="mt-6 rounded-xs border border-border bg-muted/30 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-foreground">Code d’enrôlement à usage unique</h2>
              <p className="text-xs text-muted-foreground">
                Valide jusqu’au <span className="tabular-nums">{formatFrenchDateTime(issued.expiresAt)}</span> (15 minutes). Il ne sera plus affiché après fermeture.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="rounded-xs border border-border bg-background px-3 py-1.5 font-mono text-base font-semibold tracking-wider tabular-nums text-foreground">
                {issued.code}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyCode(issued.code)}
                className={BUTTON_OUTLINE}
              >
                {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
                {copied ? 'Copié' : 'Copier'}
              </button>
            </div>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Saisissez ce code sur le poste local dans <span className="font-medium text-foreground">Paramètres → Synchronisation cloud</span>, puis vérifiez l’empreinte courte ci-dessous avant d’activer le poste.
          </p>
        </section>
      )}

      <Section title={`Postes enregistrés (${rows.length})`}>
        {rows.length === 0 ? (
          <EmptyState>
            Aucun poste local n’est encore relié à cette école. Cliquez sur « Générer un code » pour autoriser le serveur de l’établissement.
          </EmptyState>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Poste</Th>
                <Th>Empreinte à vérifier</Th>
                <Th>État</Th>
                <Th>Dernier contact</Th>
                <Th className="text-right">Action</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const badge = describeHubEnrollmentStatus(row.status)
                const isRowBusy = busyHubId === row.hubId
                const isConfirming = confirmRevokeId === row.hubId
                return (
                  <tr key={row.id}>
                    <Td>
                      <div className="font-mono text-xs text-foreground">{row.hubId}</div>
                      <div className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                        Enrôlé le {formatFrenchDateTime(row.enrolledAt)}
                      </div>
                    </Td>
                    <Td>
                      <span className="font-mono text-sm font-medium tabular-nums text-foreground">{row.shortCode}</span>
                    </Td>
                    <Td>
                      <span className={statusBadgeClass(badge.tone)}>{badge.label}</span>
                    </Td>
                    <Td className="tabular-nums text-muted-foreground">
                      {row.status === 'REVOKED' && row.revokedAt
                        ? `Révoqué le ${formatFrenchDateTime(row.revokedAt)}`
                        : formatFrenchDateTime(row.lastSeenAt)}
                    </Td>
                    <Td className="text-right">
                      {row.status === 'REVOKED' ? (
                        <span className="text-xs text-muted-foreground">—</span>
                      ) : isConfirming ? (
                        <span className="inline-flex items-center gap-3 text-sm">
                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={() => void handleAction(row.hubId, 'REVOKE')}
                            className="font-medium text-destructive underline-offset-2 hover:underline disabled:opacity-50"
                          >
                            Confirmer la révocation
                          </button>
                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={() => setConfirmRevokeId(null)}
                            className="text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                          >
                            Annuler
                          </button>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-4 text-sm">
                          {row.status === 'PENDING' && (
                            <button
                              type="button"
                              disabled={isRowBusy || activeCount > 0}
                              title={activeCount > 0 ? 'Révoquez d’abord le poste actif' : undefined}
                              onClick={() => void handleAction(row.hubId, 'ACTIVATE')}
                              className="font-medium text-foreground underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              Activer
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isRowBusy}
                            onClick={() => setConfirmRevokeId(row.hubId)}
                            className="text-destructive underline-offset-2 hover:underline disabled:opacity-50"
                          >
                            Révoquer
                          </button>
                        </span>
                      )}
                    </Td>
                  </tr>
                )
              })}
            </tbody>
          </Table>
        )}
      </Section>
    </div>
  )
}
