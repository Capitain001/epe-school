import { useState, type FormEvent } from 'react'
import {
  Badge,
  Banner,
  buttonClass,
  EmptyState,
  Field,
  FormError,
  Icon,
  inputClass,
  LoadingList,
  OfflineNotice,
  Spinner,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { formatIsoDate } from '../../lib/academicCalendar'
import { formatAmount } from '../../lib/financeLot6'
import { describeCashDifference } from '../../lib/treasuryLot41'
import { dataOf, expectData, useActionRunner, useApiData } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>

/** Ouverture, suivi en direct, clôture immuable et historique des sessions de caisse. */
export function CashSessionPanel({ api }: { api: Api }) {
  const openSession = useApiData(() => api.getOpenCashSessionAction(), [api])
  const sessions = useApiData(() => api.getCashSessionsAction({ limit: 50 }), [api])
  const writer = useActionRunner()

  const [initialBalance, setInitialBalance] = useState('0')
  const [openNotes, setOpenNotes] = useState('')
  const [actualBalance, setActualBalance] = useState('')
  const [closeNotes, setCloseNotes] = useState('')

  const current = dataOf(openSession.result)
  const history = dataOf(sessions.result)

  if (openSession.offline || sessions.offline) {
    return <OfflineNotice onRetry={() => { openSession.reload(); sessions.reload() }} />
  }
  if (!history) return <LoadingList rows={5} />

  const parsedActual = actualBalance.trim() === '' ? null : Number(actualBalance)
  const previewDiff =
    current && parsedActual !== null && Number.isFinite(parsedActual)
      ? Math.round((parsedActual - current.currentTheoreticalBalance) * 100) / 100
      : null

  async function handleOpen(event: FormEvent) {
    event.preventDefault()
    const done = await writer.run(async () => {
      expectData(
        await api.openCashSessionAction({
          initialBalance: Number(initialBalance),
          ...(openNotes.trim() ? { notes: openNotes.trim() } : {}),
        }),
      )
    }, 'Session de caisse ouverte')
    if (done) {
      setInitialBalance('0')
      setOpenNotes('')
      openSession.reload()
      sessions.reload()
    }
  }

  async function handleClose(event: FormEvent) {
    event.preventDefault()
    if (!current || parsedActual === null) return
    const done = await writer.run(async () => {
      expectData(
        await api.closeCashSessionAction({
          cashSessionId: current.id,
          data: {
            finalActualBalance: parsedActual,
            ...(closeNotes.trim() ? { notes: closeNotes.trim() } : {}),
          },
        }),
      )
    }, 'Session de caisse clôturée')
    if (done) {
      setActualBalance('')
      setCloseNotes('')
      openSession.reload()
      sessions.reload()
    }
  }

  return (
    <div className="space-y-8">
      {current ? (
        <section className="space-y-4 border-b border-[var(--border)] pb-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge tone="success">Session ouverte</Badge>
              <span className="text-xs text-[var(--muted)]">
                Ouverte le {formatIsoDate(current.openedAt)} · {current.cashPaymentsCount} encaissement(s) espèces
              </span>
            </div>
          </div>

          <div className="grid gap-4 border-y border-[var(--border)] py-3 sm:grid-cols-3">
            <div>
              <div className="text-xs text-[var(--muted)]">Fonds initial</div>
              <div className="font-mono text-base font-medium">{formatAmount(current.initialBalance)}</div>
            </div>
            <div>
              <div className="text-xs text-[var(--muted)]">Encaissements espèces</div>
              <div className="font-mono text-base font-medium">{formatAmount(current.cashReceiptsTotal)}</div>
            </div>
            <div>
              <div className="text-xs text-[var(--muted)]">Solde théorique</div>
              <div className="font-mono text-base font-medium">{formatAmount(current.currentTheoreticalBalance)}</div>
            </div>
          </div>

          <form onSubmit={handleClose} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Montant réellement compté">
                <input
                  className={inputClass}
                  type="number"
                  min={0}
                  step={1}
                  value={actualBalance}
                  onChange={(e) => setActualBalance(e.target.value)}
                  required
                />
              </Field>
              <Field label={previewDiff !== null && previewDiff !== 0 ? 'Note justificative (obligatoire)' : 'Note (optionnel)'}>
                <input
                  className={inputClass}
                  value={closeNotes}
                  onChange={(e) => setCloseNotes(e.target.value)}
                  required={previewDiff !== null && previewDiff !== 0}
                  placeholder="Justification en cas d'écart…"
                />
              </Field>
              <div className="flex items-end">
                {previewDiff !== null && (
                  <Badge tone={describeCashDifference(previewDiff).tone}>
                    {describeCashDifference(previewDiff).label}
                  </Badge>
                )}
              </div>
            </div>

            <FormError message={writer.error} />

            <button className={buttonClass} disabled={writer.busy || actualBalance.trim() === ''}>
              {writer.busy ? <Spinner size={14} /> : <Icon name="check" />}
              Clôturer la session (immuable)
            </button>
          </form>
        </section>
      ) : (
        <section className="space-y-4 border-b border-[var(--border)] pb-6">
          <Banner tone="info">
            Aucune session de caisse ouverte pour votre compte. Ouvrez une session pour rattacher automatiquement vos encaissements espèces.
          </Banner>
          <form onSubmit={handleOpen} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Fonds de caisse initial">
                <input
                  className={inputClass}
                  type="number"
                  min={0}
                  step={1}
                  value={initialBalance}
                  onChange={(e) => setInitialBalance(e.target.value)}
                  required
                />
              </Field>
              <Field label="Notes (optionnel)">
                <input
                  className={inputClass}
                  value={openNotes}
                  onChange={(e) => setOpenNotes(e.target.value)}
                />
              </Field>
            </div>

            <FormError message={writer.error} />

            <button className={buttonClass} disabled={writer.busy}>
              {writer.busy ? <Spinner size={14} /> : <Icon name="plus" />}
              Ouvrir la caisse
            </button>
          </form>
        </section>
      )}

      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
          Historique des sessions ({history.length})
        </h3>
        {history.length === 0 ? (
          <EmptyState title="Aucune session enregistrée" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                  <th className="py-2 pr-3 font-medium">Ouverture</th>
                  <th className="py-2 pr-3 font-medium">Caissier</th>
                  <th className="py-2 pr-3 font-medium">Statut</th>
                  <th className="py-2 pr-3 text-right font-medium">Initial</th>
                  <th className="py-2 pr-3 text-right font-medium">Théorique</th>
                  <th className="py-2 pr-3 text-right font-medium">Compté</th>
                  <th className="py-2 pr-3 font-medium">Écart</th>
                  <th className="py-2 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody>
                {history.map((s) => {
                  const diffInfo = s.difference === null ? null : describeCashDifference(s.difference)
                  return (
                    <tr key={s.id} className="border-b border-[var(--border)]">
                      <td className="py-2 pr-3 font-mono">{formatIsoDate(s.openedAt)}</td>
                      <td className="py-2 pr-3">
                        {[s.cashier.lastName?.toUpperCase(), s.cashier.firstName].filter(Boolean).join(' ') || '—'}
                      </td>
                      <td className="py-2 pr-3">
                        <Badge tone={s.closedAt ? 'neutral' : 'success'}>
                          {s.closedAt ? 'Clôturée' : 'Ouverte'}
                        </Badge>
                      </td>
                      <td className="py-2 pr-3 text-right font-mono">{formatAmount(s.initialBalance)}</td>
                      <td className="py-2 pr-3 text-right font-mono">
                        {s.finalTheoreticalBalance === null ? '—' : formatAmount(s.finalTheoreticalBalance)}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono">
                        {s.finalActualBalance === null ? '—' : formatAmount(s.finalActualBalance)}
                      </td>
                      <td className="py-2 pr-3">
                        {diffInfo ? <Badge tone={diffInfo.tone}>{diffInfo.label}</Badge> : '—'}
                      </td>
                      <td className="py-2 text-[var(--muted)]">{s.notes || '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
