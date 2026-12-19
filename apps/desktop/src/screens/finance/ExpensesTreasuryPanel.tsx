import { useMemo, useState, type FormEvent } from 'react'
import {
  Badge,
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
import { formatAmount, PAYMENT_METHOD_LABEL } from '../../lib/financeLot6'
import {
  currentYearMonth,
  EXPENSE_PAYMENT_METHOD_LABEL,
  EXPENSE_STATUS_LABEL,
  EXPENSE_STATUS_TONE,
  monthDateRange,
  type ExpensePaymentMethod,
  type ExpenseStatus,
} from '../../lib/treasuryLot41'
import { DocumentAttachmentsPanel } from '../documents/DocumentAttachmentsPanel'
import { dataOf, expectData, useActionRunner, useApiData, type DataOf } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>
type ExpenseRow = DataOf<Api['getExpensesAction']>[number]

/** Synthèse de trésorerie mensuelle, catégories de dépenses et workflow d'approbation/règlement. */
export function ExpensesTreasuryPanel({ api }: { api: Api }) {
  const [month, setMonth] = useState(currentYearMonth)
  const [statusFilter, setStatusFilter] = useState<ExpenseStatus | ''>('')
  const [categoryFilter, setCategoryFilter] = useState('')

  const range = useMemo(() => monthDateRange(month), [month])

  const summary = useApiData(
    () => api.getTreasurySummaryAction({ from: range.fromIso, to: range.toIso }),
    [api, range.fromIso, range.toIso],
  )
  const categories = useApiData(() => api.getExpenseCategoriesAction(), [api])
  const expenses = useApiData(
    () =>
      api.getExpensesAction({
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(categoryFilter ? { categoryId: categoryFilter } : {}),
        from: range.fromIso,
        to: range.toIso,
      }),
    [api, statusFilter, categoryFilter, range.fromIso, range.toIso],
  )
  const writer = useActionRunner()

  const [catName, setCatName] = useState('')
  const [form, setForm] = useState({ categoryId: '', amount: '', description: '' })
  const [rejecting, setRejecting] = useState<ExpenseRow | null>(null)
  const [attaching, setAttaching] = useState<ExpenseRow | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [paying, setPaying] = useState<ExpenseRow | null>(null)
  const [payMethod, setPayMethod] = useState<ExpensePaymentMethod>('CASH')
  const [payNotes, setPayNotes] = useState('')

  const sumData = dataOf(summary.result)
  const catRows = dataOf(categories.result) ?? []
  const expRows = dataOf(expenses.result)

  if (summary.offline || expenses.offline || categories.offline) {
    return (
      <OfflineNotice
        onRetry={() => {
          summary.reload()
          categories.reload()
          expenses.reload()
        }}
      />
    )
  }
  if (!expRows) return <LoadingList rows={5} />

  function reloadAll() {
    summary.reload()
    categories.reload()
    expenses.reload()
  }

  async function addCategory(event: FormEvent) {
    event.preventDefault()
    const done = await writer.run(async () => {
      expectData(await api.createExpenseCategoryAction({ name: catName }))
    }, 'Catégorie ajoutée')
    if (done) {
      setCatName('')
      categories.reload()
    }
  }

  async function deleteCategory(id: string) {
    const done = await writer.run(async () => {
      expectData(await api.removeExpenseCategoryAction({ expenseCategoryId: id }))
    }, 'Catégorie supprimée')
    if (done) categories.reload()
  }

  async function createExpense(event: FormEvent) {
    event.preventDefault()
    const done = await writer.run(async () => {
      expectData(
        await api.createExpenseAction({
          categoryId: form.categoryId,
          amount: Number(form.amount),
          description: form.description,
        }),
      )
    }, 'Dépense enregistrée (en attente)')
    if (done) {
      setForm({ categoryId: '', amount: '', description: '' })
      reloadAll()
    }
  }

  async function approve(id: string) {
    const done = await writer.run(async () => {
      expectData(await api.approveExpenseAction({ expenseId: id }))
    }, 'Dépense approuvée')
    if (done) reloadAll()
  }

  async function confirmReject(event: FormEvent) {
    event.preventDefault()
    if (!rejecting) return
    const done = await writer.run(async () => {
      expectData(
        await api.rejectExpenseAction({
          expenseId: rejecting.id,
          data: { reason: rejectReason },
        }),
      )
    }, 'Dépense rejetée')
    if (done) {
      setRejecting(null)
      setRejectReason('')
      reloadAll()
    }
  }

  async function confirmPaid(event: FormEvent) {
    event.preventDefault()
    if (!paying) return
    const done = await writer.run(async () => {
      expectData(
        await api.markExpensePaidAction({
          expenseId: paying.id,
          data: {
            paymentMethod: payMethod,
            ...(payNotes.trim() ? { notes: payNotes.trim() } : {}),
          },
        }),
      )
    }, 'Dépense marquée payée')
    if (done) {
      setPaying(null)
      setPayNotes('')
      reloadAll()
    }
  }

  async function remove(id: string) {
    const done = await writer.run(async () => {
      expectData(await api.removeExpenseAction({ expenseId: id }))
    }, 'Dépense supprimée')
    if (done) reloadAll()
  }

  return (
    <div className="space-y-8">
      {/* Bandeau de synthèse mensuelle à plat */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
            Synthèse de trésorerie
          </h3>
          <input
            type="month"
            className={`${inputClass} w-44`}
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            aria-label="Mois de synthèse"
          />
        </div>

        {sumData && (
          <div className="grid gap-4 border-y border-[var(--border)] py-3 sm:grid-cols-4">
            <div>
              <div className="text-xs text-[var(--muted)]">Encaissements</div>
              <div className="font-mono text-base font-medium">{formatAmount(sumData.totalReceipts)}</div>
              <div className="mt-1 flex flex-wrap gap-x-2 text-[11px] text-[var(--muted)]">
                {Object.entries(sumData.receiptsByMethod).map(([m, total]) => (
                  <span key={m}>
                    {PAYMENT_METHOD_LABEL[m as keyof typeof PAYMENT_METHOD_LABEL] ?? m}: {formatAmount(total)}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--muted)]">Dépenses payées (PAID)</div>
              <div className="font-mono text-base font-medium">{formatAmount(sumData.totalPaidExpenses)}</div>
            </div>
            <div>
              <div className="text-xs text-[var(--muted)]">Engagé à payer (APPROVED)</div>
              <div className="font-mono text-base font-medium text-[var(--muted)]">
                {formatAmount(sumData.committedApprovedExpenses)}
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--muted)]">Solde net ({sumData.currency})</div>
              <div className="font-mono text-base font-semibold">
                {formatAmount(sumData.netBalance)}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Catégories compactes */}
      <section className="space-y-3 border-b border-[var(--border)] pb-6">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
          Catégories de dépenses ({catRows.length})
        </h3>
        <form onSubmit={addCategory} className="flex flex-wrap items-end gap-2">
          <input
            className={`${inputClass} max-w-xs`}
            placeholder="Nouvelle catégorie (ex. Fournitures, Électricité)…"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            required
          />
          <button className={secondaryButtonClass} disabled={writer.busy || !catName.trim()}>
            <Icon name="plus" /> Ajouter
          </button>
        </form>
        {catRows.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {catRows.map((c) => (
              <span
                key={c.id}
                className="inline-flex items-center gap-2 rounded-xs border border-[var(--border)] px-2 py-1 text-xs"
              >
                <span>{c.name}</span>
                <span className="font-mono text-[11px] text-[var(--muted)]">({c._count.expenses})</span>
                {c._count.expenses === 0 && (
                  <button
                    type="button"
                    className={dangerLinkClass}
                    onClick={() => deleteCategory(c.id)}
                    title="Supprimer la catégorie"
                  >
                    ×
                  </button>
                )}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Saisie d'une dépense */}
      <form onSubmit={createExpense} className="space-y-4 border-b border-[var(--border)] pb-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Catégorie">
            <select
              className={selectClass}
              value={form.categoryId}
              onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
              required
            >
              <option value="">Choisir…</option>
              {catRows.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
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
          <Field label="Libellé">
            <input
              className={inputClass}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Objet de la dépense…"
              required
            />
          </Field>
        </div>

        {!rejecting && !paying && <FormError message={writer.error} />}

        <button className={buttonClass} disabled={writer.busy || !form.categoryId || !form.amount || !form.description.trim()}>
          {writer.busy ? <Spinner size={14} /> : <Icon name="plus" />}
          Enregistrer la dépense
        </button>
      </form>

      {/* Liste filtrable des dépenses */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            className={`${selectClass} w-44`}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ExpenseStatus | '')}
          >
            <option value="">Tous les statuts</option>
            {Object.entries(EXPENSE_STATUS_LABEL).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
          <select
            className={`${selectClass} w-48`}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="">Toutes les catégories</option>
            {catRows.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        {expRows.length === 0 ? (
          <EmptyState title="Aucune dépense sur cette période" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 pr-3 font-medium">Catégorie</th>
                  <th className="py-2 pr-3 font-medium">Libellé</th>
                  <th className="py-2 pr-3 text-right font-medium">Montant</th>
                  <th className="py-2 pr-3 font-medium">Statut</th>
                  <th className="py-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {expRows.map((exp) => (
                  <tr key={exp.id} className="border-b border-[var(--border)]">
                    <td className="py-2 pr-3 font-mono">{formatIsoDate(exp.date)}</td>
                    <td className="py-2 pr-3">{exp.category.name}</td>
                    <td className="py-2 pr-3">{exp.description}</td>
                    <td className="py-2 pr-3 text-right font-mono">{formatAmount(exp.amount)}</td>
                    <td className="py-2 pr-3">
                      <Badge tone={EXPENSE_STATUS_TONE[exp.status]}>
                        {EXPENSE_STATUS_LABEL[exp.status]}
                      </Badge>
                    </td>
                    <td className="py-2 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button type="button" className="text-[var(--accent)] hover:underline" onClick={() => setAttaching(exp)}>
                          Justificatifs
                        </button>
                        {exp.status === 'PENDING' && (
                          <>
                            <button type="button" className="text-[var(--accent)] hover:underline" onClick={() => approve(exp.id)}>
                              Approuver
                            </button>
                            <button type="button" className={dangerLinkClass} onClick={() => setRejecting(exp)}>
                              Rejeter
                            </button>
                          </>
                        )}
                        {exp.status === 'APPROVED' && (
                          <button type="button" className="text-[var(--accent)] hover:underline" onClick={() => setPaying(exp)}>
                            Marquer payée
                          </button>
                        )}
                        {exp.status !== 'PAID' && (
                          <button type="button" className={dangerLinkClass} onClick={() => remove(exp.id)}>
                            Supprimer
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ReusableDialog
        open={Boolean(rejecting)}
        onClose={() => { if (!writer.busy) { setRejecting(null); setRejectReason('') } }}
        closeDisabled={writer.busy}
        title="Rejeter la dépense"
      >
        <form onSubmit={confirmReject} className="space-y-4">
          <Field label="Motif du rejet (obligatoire)">
            <input
              className={inputClass}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              required
            />
          </Field>
          <FormError message={writer.error} />
          <div className="flex justify-end gap-2">
            <button type="button" className={secondaryButtonClass} onClick={() => setRejecting(null)}>
              Annuler
            </button>
            <button className={buttonClass} disabled={writer.busy || !rejectReason.trim()}>
              Confirmer le rejet
            </button>
          </div>
        </form>
      </ReusableDialog>

      <ReusableDialog
        open={Boolean(attaching)}
        title={attaching ? `Justificatifs · ${attaching.description}` : 'Justificatifs'}
        onClose={() => setAttaching(null)}
      >
        <div className="mx-auto max-w-2xl pt-6">
          {attaching && <DocumentAttachmentsPanel api={api} resourceType="EXPENSE" resourceId={attaching.id} types={['FINANCE', 'GENERAL']} title="Justificatifs" />}
        </div>
      </ReusableDialog>

      <ReusableDialog
        open={Boolean(paying)}
        onClose={() => { if (!writer.busy) { setPaying(null); setPayNotes('') } }}
        closeDisabled={writer.busy}
        title="Marquer la dépense payée"
      >
        <form onSubmit={confirmPaid} className="space-y-4">
          <Field label="Mode de règlement">
            <select
              className={selectClass}
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as ExpensePaymentMethod)}
            >
              {Object.entries(EXPENSE_PAYMENT_METHOD_LABEL).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </Field>
          <Field label="Notes / référence (optionnel)">
            <input
              className={inputClass}
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
            />
          </Field>
          <FormError message={writer.error} />
          <div className="flex justify-end gap-2">
            <button type="button" className={secondaryButtonClass} onClick={() => setPaying(null)}>
              Annuler
            </button>
            <button className={buttonClass} disabled={writer.busy}>
              Confirmer le règlement
            </button>
          </div>
        </form>
      </ReusableDialog>
    </div>
  )
}
