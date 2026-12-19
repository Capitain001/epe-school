import { useState, type FormEvent } from 'react'
import {
  Badge,
  Banner,
  buttonClass,
  dangerLinkClass,
  EmptyState,
  Field,
  FormError,
  Icon,
  inputClass,
  LoadingList,
  OfflineNotice,
  ReusableDialog,
  secondaryButtonClass,
  selectClass,
  Spinner,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { formatIsoDate } from '../../lib/academicCalendar'
import { downloadCsv } from '../../lib/exportTable'
import { formatAmount, PAYMENT_METHOD_LABEL, type PaymentMethod } from '../../lib/financeLot6'
import { dataOf, expectData, useActionRunner, useApiData, type DataOf } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>
type PaymentRow = DataOf<Api['getPaymentsAction']>[number]

/** Encaissements atomiques (`Payment` + `PaymentAllocation`) et annulation logique (D2). */
export function PaymentsPanel({ api }: { api: Api }) {
  const payments = useApiData(() => api.getPaymentsAction(), [api])
  const studentFees = useApiData(() => api.getStudentFeesAction(), [api])
  const writer = useActionRunner()

  const [form, setForm] = useState({
    studentFeeId: '',
    amount: '',
    method: 'CASH' as PaymentMethod,
    reference: '',
  })
  const [lastReceipt, setLastReceipt] = useState<{
    receiptNumber: string
    amount: number
    cashOutOfSession: boolean
  } | null>(null)
  const [canceling, setCanceling] = useState<PaymentRow | null>(null)
  const [cancelReason, setCancelReason] = useState('')

  const rows = dataOf(payments.result)
  const feeRows = dataOf(studentFees.result) ?? []

  if (payments.offline) return <OfflineNotice onRetry={payments.reload} />
  if (!rows) return <LoadingList rows={5} />

  async function submit(event: FormEvent) {
    event.preventDefault()
    const amount = Number(form.amount)
    let created: { receiptNumber: string; amount: number; cashOutOfSession: boolean } | null = null
    const done = await writer.run(async () => {
      const res = expectData(
        await api.recordPaymentAction({
          amount,
          method: form.method,
          reference: form.reference.trim() || null,
          allocations: [{ studentFeeId: form.studentFeeId, amount }],
        }),
      )
      created = {
        receiptNumber: res.receiptNumber,
        amount: res.amount,
        cashOutOfSession: res.method === 'CASH' && !res.cashSessionId,
      }
    }, 'Paiement encaissé')
    if (done) {
      if (created) setLastReceipt(created)
      setForm({ studentFeeId: '', amount: '', method: 'CASH', reference: '' })
      payments.reload()
      studentFees.reload()
    }
  }

  async function confirmCancel(event: FormEvent) {
    event.preventDefault()
    if (!canceling) return
    const done = await writer.run(async () => {
      expectData(await api.cancelPaymentAction({ paymentId: canceling.id, data: { cancelReason } }))
    }, 'Paiement annulé')
    if (done) {
      setCanceling(null)
      setCancelReason('')
      payments.reload()
      studentFees.reload()
    }
  }

  return (
    <div className="space-y-8">
      {lastReceipt && (
        <div className="space-y-2">
          <Banner tone="success">
            Reçu <span className="font-mono font-medium">{lastReceipt.receiptNumber}</span> émis pour{' '}
            <span className="font-medium">{formatAmount(lastReceipt.amount)}</span>.
          </Banner>
          {lastReceipt.cashOutOfSession && (
            <Banner tone="warning">
              Paiement espèces enregistré hors session de caisse (aucune session ouverte pour votre compte).
            </Banner>
          )}
        </div>
      )}

      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Frais élève à imputer">
            <select
              className={selectClass}
              value={form.studentFeeId}
              onChange={(e) => {
                const id = e.target.value
                const fee = feeRows.find((f) => f.id === id)
                setForm((f) => ({ ...f, studentFeeId: id, amount: fee && fee.balance > 0 ? String(fee.balance) : f.amount }))
              }}
              required
            >
              <option value="">Choisir un frais…</option>
              {feeRows.map((f) => (
                <option key={f.id} value={f.id}>
                  {[f.enrollment.student.user.lastName?.toUpperCase(), f.enrollment.student.user.firstName].filter(Boolean).join(' ')} · {f.feeStructure.name} (solde {formatAmount(f.balance)})
                </option>
              ))}
            </select>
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
          <Field label="Mode de paiement">
            <select
              className={selectClass}
              value={form.method}
              onChange={(e) => setForm((f) => ({ ...f, method: e.target.value as PaymentMethod }))}
            >
              {Object.entries(PAYMENT_METHOD_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <Field label="Référence (optionnel)">
            <input
              className={inputClass}
              value={form.reference}
              onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))}
            />
          </Field>
        </div>

        {!canceling && <FormError message={writer.error} />}

        <div className="flex flex-wrap items-center gap-2">
          <button className={buttonClass} disabled={writer.busy || !form.studentFeeId || !form.amount}>
            {writer.busy ? <Spinner size={14} /> : <Icon name="plus" />}
            Encaisser et émettre le reçu
          </button>
          {rows.length > 0 && (
            <button
              type="button"
              className={secondaryButtonClass}
              onClick={() =>
                downloadCsv(
                  `encaissements-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['Reçu', 'Date', 'Mode', 'Montant', 'Statut', 'Référence'],
                  rows.map((p) => [
                    p.receiptNumber,
                    formatIsoDate(p.paidAt),
                    PAYMENT_METHOD_LABEL[p.method as PaymentMethod] ?? p.method,
                    p.amount,
                    p.canceledAt ? 'Annulé' : 'Valide',
                    p.reference ?? '',
                  ]),
                )
              }
            >
              Exporter CSV
            </button>
          )}
        </div>
      </form>

      {rows.length === 0 ? (
        <EmptyState icon="book" title="Aucun encaissement" hint="Les paiements encaissés apparaissent ici avec leur numéro de reçu et leurs imputations." />
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[var(--muted)]">
              <th className="py-2 font-normal">Reçu</th>
              <th className="font-normal">Date</th>
              <th className="font-normal">Mode</th>
              <th className="font-normal">Imputations</th>
              <th className="text-right font-normal">Montant</th>
              <th className="font-normal">État</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className="border-t border-[var(--border)]">
                <td className="py-2 font-mono text-xs font-medium">{p.receiptNumber}</td>
                <td className="tabular-nums text-[var(--muted)]">{formatIsoDate(p.paidAt)}</td>
                <td>{PAYMENT_METHOD_LABEL[p.method as PaymentMethod]}</td>
                <td className="text-xs text-[var(--muted)]">
                  {p.allocations
                    .map((a) => `${a.studentFee.enrollment.student.user.lastName ?? ''} · ${a.studentFee.feeStructure.name} (${formatAmount(a.amount)})`)
                    .join(' ; ')}
                </td>
                <td className="text-right tabular-nums font-medium">{formatAmount(p.amount)}</td>
                <td>{p.canceledAt ? <Badge tone="danger">Annulé</Badge> : <Badge tone="success">Valide</Badge>}</td>
                <td className="text-right">
                  {!p.canceledAt && (
                    <button
                      type="button"
                      className={dangerLinkClass}
                      disabled={writer.busy}
                      onClick={() => { setCanceling(p); setCancelReason('') }}
                    >
                      Annuler
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <ReusableDialog
        open={!!canceling}
        title={canceling ? `Annuler le reçu ${canceling.receiptNumber}` : 'Annuler'}
        onClose={() => !writer.busy && setCanceling(null)}
        closeDisabled={writer.busy}
      >
        <form onSubmit={confirmCancel} className="mx-auto max-w-xl space-y-5 pt-6">
          <p className="text-sm text-[var(--muted)]">
            Le paiement n’est jamais supprimé : il passe en statut Annulé et ses imputations sont neutralisées dans les soldes.
          </p>
          <Field label="Motif d’annulation">
            <input
              className={inputClass}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              minLength={3}
              required
            />
          </Field>
          <FormError message={writer.error} />
          <div className="flex items-center gap-3">
            <button className={buttonClass} disabled={writer.busy || cancelReason.trim().length < 3}>
              {writer.busy ? <Spinner size={14} /> : <Icon name="check" />}
              Confirmer l’annulation
            </button>
            <button type="button" className={secondaryButtonClass} onClick={() => setCanceling(null)} disabled={writer.busy}>
              Fermer
            </button>
          </div>
        </form>
      </ReusableDialog>
    </div>
  )
}
