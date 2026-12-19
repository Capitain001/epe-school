import { useState, type FormEvent } from 'react'
import {
  Badge,
  buttonClass,
  EmptyState,
  Field,
  FormError,
  Icon,
  inputClass,
  linkButtonClass,
  LoadingList,
  OfflineNotice,
  ReusableDialog,
  secondaryButtonClass,
  selectClass,
  Spinner,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { formatIsoDate } from '../../lib/academicCalendar'
import {
  formatAmount,
  PAYMENT_TX_STATUS_LABEL,
  PAYMENT_TX_STATUS_TONE,
  type PaymentTxStatus,
} from '../../lib/financeLot6'
import { dataOf, expectData, useActionRunner, useApiData, type DataOf } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>
type PaymentTxRow = DataOf<Api['getPaymentTransactionsAction']>[number]

/** Transactions Mobile Money brutes (idempotence `providerRef`) et rapprochement manuel. */
export function MobileMoneyPanel({ api }: { api: Api }) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | PaymentTxStatus>('ALL')
  const txs = useApiData(
    () => api.getPaymentTransactionsAction(statusFilter === 'ALL' ? undefined : statusFilter),
    [api, statusFilter],
  )
  const studentFees = useApiData(() => api.getStudentFeesAction(), [api])
  const writer = useActionRunner()

  const [form, setForm] = useState({ provider: 'TMONEY', providerRef: '', amount: '', payerPhone: '' })
  const [reconciling, setReconciling] = useState<PaymentTxRow | null>(null)
  const [targetFeeId, setTargetFeeId] = useState('')

  const rows = dataOf(txs.result)
  const feeRows = dataOf(studentFees.result) ?? []

  if (txs.offline) return <OfflineNotice onRetry={txs.reload} />
  if (!rows) return <LoadingList rows={4} />

  async function submit(event: FormEvent) {
    event.preventDefault()
    const done = await writer.run(async () => {
      expectData(
        await api.recordPaymentTransactionAction({
          provider: form.provider,
          providerRef: form.providerRef,
          amount: Number(form.amount),
          payerPhone: form.payerPhone.trim() || null,
        }),
      )
    }, 'Transaction enregistrée')
    if (done) {
      setForm((f) => ({ ...f, providerRef: '', amount: '', payerPhone: '' }))
      txs.reload()
    }
  }

  async function confirmReconcile(event: FormEvent) {
    event.preventDefault()
    if (!reconciling || !targetFeeId) return
    const done = await writer.run(async () => {
      expectData(
        await api.reconcilePaymentTransactionAction({
          transactionId: reconciling.id,
          data: { allocations: [{ studentFeeId: targetFeeId, amount: reconciling.amount }] },
        }),
      )
    }, 'Transaction rapprochée et reçu émis')
    if (done) {
      setReconciling(null)
      setTargetFeeId('')
      txs.reload()
      studentFees.reload()
    }
  }

  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-5">
        <Field label="Opérateur">
          <input
            className={inputClass}
            value={form.provider}
            onChange={(e) => setForm((f) => ({ ...f, provider: e.target.value }))}
            required
          />
        </Field>
        <Field label="Référence opérateur">
          <input
            className={inputClass}
            value={form.providerRef}
            onChange={(e) => setForm((f) => ({ ...f, providerRef: e.target.value }))}
            required
          />
        </Field>
        <Field label="Montant">
          <input
            className={inputClass}
            type="number"
            min={0.01}
            step={1}
            value={form.amount}
            onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
            required
          />
        </Field>
        <Field label="Tél. payeur">
          <input
            className={inputClass}
            value={form.payerPhone}
            onChange={(e) => setForm((f) => ({ ...f, payerPhone: e.target.value }))}
          />
        </Field>
        <div className="flex items-end">
          <button className={buttonClass} disabled={writer.busy || !form.providerRef.trim() || !form.amount}>
            {writer.busy ? <Spinner size={14} /> : <Icon name="plus" />}
            Enregistrer
          </button>
        </div>
      </form>

      {!reconciling && <FormError message={writer.error} />}

      <section className="space-y-4 border-t border-[var(--border)] pt-6">
        <select
          className={`${selectClass} !h-8 !w-44`}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | PaymentTxStatus)}
          aria-label="Filtrer par statut"
        >
          <option value="ALL">Tous les statuts</option>
          {Object.entries(PAYMENT_TX_STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>

        {rows.length === 0 ? (
          <EmptyState icon="book" title="Aucune transaction Mobile Money" hint="Les transactions opérateur brutes apparaissent ici avant et après rapprochement." />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[var(--muted)]">
                <th className="py-2 font-normal">Opérateur · Réf.</th>
                <th className="font-normal">Payeur</th>
                <th className="font-normal">Date</th>
                <th className="text-right font-normal">Montant</th>
                <th className="font-normal">Statut</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((tx) => (
                <tr key={tx.id} className="border-t border-[var(--border)]">
                  <td className="py-2 font-mono text-xs">
                    <span className="font-semibold">{tx.provider}</span> · {tx.providerRef}
                  </td>
                  <td className="text-[var(--muted)]">{tx.payerPhone ?? '—'}</td>
                  <td className="tabular-nums text-[var(--muted)]">{formatIsoDate(tx.receivedAt)}</td>
                  <td className="text-right tabular-nums font-medium">{formatAmount(tx.amount)}</td>
                  <td>
                    <Badge tone={PAYMENT_TX_STATUS_TONE[tx.status as PaymentTxStatus]}>
                      {PAYMENT_TX_STATUS_LABEL[tx.status as PaymentTxStatus]}
                    </Badge>
                    {tx.payment && <span className="ml-2 font-mono text-xs text-[var(--muted)]">{tx.payment.receiptNumber}</span>}
                  </td>
                  <td className="text-right">
                    {(tx.status === 'RECEIVED' || tx.status === 'UNMATCHED') && (
                      <button
                        type="button"
                        className={linkButtonClass}
                        disabled={writer.busy}
                        onClick={() => { setReconciling(tx); setTargetFeeId('') }}
                      >
                        Rapprocher
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <ReusableDialog
        open={!!reconciling}
        title={reconciling ? `Rapprocher ${reconciling.provider} · ${reconciling.providerRef}` : 'Rapprocher'}
        onClose={() => !writer.busy && setReconciling(null)}
        closeDisabled={writer.busy}
      >
        <form onSubmit={confirmReconcile} className="mx-auto max-w-xl space-y-5 pt-6">
          <p className="text-sm text-[var(--muted)]">
            Montant à imputer : <span className="font-medium text-[var(--foreground)]">{reconciling ? formatAmount(reconciling.amount) : ''}</span>.
            Crée un paiement Mobile Money et émet automatiquement le reçu.
          </p>
          <Field label="Frais élève cible">
            <select className={selectClass} value={targetFeeId} onChange={(e) => setTargetFeeId(e.target.value)} required>
              <option value="">Choisir…</option>
              {feeRows.map((f) => (
                <option key={f.id} value={f.id}>
                  {[f.enrollment.student.user.lastName?.toUpperCase(), f.enrollment.student.user.firstName].filter(Boolean).join(' ')} · {f.feeStructure.name} (solde {formatAmount(f.balance)})
                </option>
              ))}
            </select>
          </Field>
          <FormError message={writer.error} />
          <div className="flex items-center gap-3">
            <button className={buttonClass} disabled={writer.busy || !targetFeeId}>
              {writer.busy ? <Spinner size={14} /> : <Icon name="check" />}
              Confirmer le rapprochement
            </button>
            <button type="button" className={secondaryButtonClass} onClick={() => setReconciling(null)} disabled={writer.busy}>
              Annuler
            </button>
          </div>
        </form>
      </ReusableDialog>
    </div>
  )
}
