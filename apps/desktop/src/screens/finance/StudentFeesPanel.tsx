import { useState, type FormEvent } from 'react'
import {
  Badge,
  buttonClass,
  Drawer,
  EmptyState,
  Field,
  FormError,
  Icon,
  inputClass,
  linkButtonClass,
  LoadingList,
  OfflineNotice,
  secondaryButtonClass,
  selectClass,
  Spinner,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { formatIsoDate } from '../../lib/academicCalendar'
import { describeBalance, formatAmount, splitIntoInstallments } from '../../lib/financeLot6'
import { dataOf, expectData, useActionRunner, useApiData, type DataOf } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>
type StudentFeeRow = DataOf<Api['getStudentFeesAction']>[number]

/** Frais attribués aux élèves, soldes calculés à la volée, remises et échéanciers. */
export function StudentFeesPanel({
  api,
  academicYearId,
  classrooms,
}: {
  api: Api
  academicYearId: string | null
  classrooms: { id: string; name: string }[]
}) {
  const [classroomId, setClassroomId] = useState('')
  const fees = useApiData(
    () => api.getStudentFeesAction(classroomId ? { classroomId } : undefined),
    [api, classroomId],
  )
  const structures = useApiData(() => api.getFeeStructuresAction(academicYearId ?? undefined), [api, academicYearId])
  const enrollments = useApiData(
    () => (classroomId ? api.getEnrollmentsAction(classroomId) : Promise.resolve(null)),
    [api, classroomId],
  )
  const writer = useActionRunner()

  const [assignForm, setAssignForm] = useState({ enrollmentId: '', feeStructureId: '' })
  const [openFee, setOpenFee] = useState<StudentFeeRow | null>(null)

  const rows = dataOf(fees.result)
  const structureRows = dataOf(structures.result) ?? []
  const activeEnrollments = (dataOf(enrollments.result) ?? []).filter((e) => !e.leftAt)

  if (fees.offline) return <OfflineNotice onRetry={fees.reload} />
  if (!rows) return <LoadingList rows={5} />

  async function assignFee(event: FormEvent) {
    event.preventDefault()
    if (!assignForm.enrollmentId || !assignForm.feeStructureId) return
    const done = await writer.run(async () => {
      expectData(
        await api.createStudentFeeAction({
          enrollmentId: assignForm.enrollmentId,
          feeStructureId: assignForm.feeStructureId,
        }),
      )
    }, 'Frais attribué')
    if (done) {
      setAssignForm({ enrollmentId: '', feeStructureId: '' })
      fees.reload()
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <select
          className={`${selectClass} !h-8 !w-44`}
          value={classroomId}
          onChange={(e) => {
            setClassroomId(e.target.value)
            setAssignForm((f) => ({ ...f, enrollmentId: '' }))
          }}
          aria-label="Filtrer par classe"
        >
          <option value="">Toutes les classes</option>
          {classrooms.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <span className="text-sm text-[var(--muted)]">{rows.length} frais</span>
      </div>

      {classroomId && structureRows.length > 0 && activeEnrollments.length > 0 && (
        <form onSubmit={assignFee} className="grid gap-3 sm:grid-cols-3">
          <select
            className={selectClass}
            value={assignForm.enrollmentId}
            onChange={(e) => setAssignForm((f) => ({ ...f, enrollmentId: e.target.value }))}
            required
          >
            <option value="">Attribuer à un élève…</option>
            {activeEnrollments.map((e) => (
              <option key={e.id} value={e.id}>
                {e.student.lastName.toUpperCase()} {e.student.firstName} ({e.student.matricule})
              </option>
            ))}
          </select>
          <select
            className={selectClass}
            value={assignForm.feeStructureId}
            onChange={(e) => setAssignForm((f) => ({ ...f, feeStructureId: e.target.value }))}
            required
          >
            <option value="">Tarif…</option>
            {structureRows.map((s) => (
              <option key={s.id} value={s.id}>{s.name} ({formatAmount(s.amount)})</option>
            ))}
          </select>
          <button className={secondaryButtonClass} disabled={writer.busy || !assignForm.enrollmentId || !assignForm.feeStructureId}>
            <Icon name="plus" />
            Attribuer le frais
          </button>
        </form>
      )}

      {!openFee && <FormError message={writer.error} />}

      {rows.length === 0 ? (
        <EmptyState
          icon="book"
          title="Aucun frais élève"
          hint="Sélectionnez une classe ci-dessus pour attribuer un tarif, ou admettez un candidat (attribution automatique)."
        />
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[var(--muted)]">
              <th className="py-2 font-normal">Élève</th>
              <th className="font-normal">Frais</th>
              <th className="text-right font-normal">Dû / Remise</th>
              <th className="text-right font-normal">Payé</th>
              <th className="font-normal">Solde</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((fee) => {
              const status = describeBalance(fee.balance)
              return (
                <tr key={fee.id} className="border-t border-[var(--border)]">
                  <td className="py-2">
                    <span className="font-medium">
                      {[fee.enrollment.student.user.lastName?.toUpperCase(), fee.enrollment.student.user.firstName].filter(Boolean).join(' ')}
                    </span>
                    <span className="ml-2 text-xs text-[var(--muted)]">{fee.enrollment.classroom.name}</span>
                  </td>
                  <td>{fee.feeStructure.name}</td>
                  <td className="text-right tabular-nums text-[var(--muted)]">
                    {formatAmount(fee.amountDue)}
                    {fee.discount > 0 ? ` (−${formatAmount(fee.discount)})` : ''}
                  </td>
                  <td className="text-right tabular-nums">{formatAmount(fee.paidAmount)}</td>
                  <td><Badge tone={status.tone}>{status.label}</Badge></td>
                  <td className="text-right">
                    <button type="button" className={linkButtonClass} onClick={() => setOpenFee(fee)}>
                      Remise / Échéancier
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      {openFee && (
        <StudentFeeDrawer
          api={api}
          fee={openFee}
          onClose={() => setOpenFee(null)}
          onChanged={fees.reload}
        />
      )}
    </div>
  )
}

function StudentFeeDrawer({
  api,
  fee,
  onClose,
  onChanged,
}: {
  api: Api
  fee: StudentFeeRow
  onClose: () => void
  onChanged: () => void
}) {
  const policies = useApiData(() => api.getDiscountPoliciesAction(), [api])
  const installments = useApiData(() => api.getFeeInstallmentsAction(fee.id), [api, fee.id])
  const writer = useActionRunner()

  const policyRows = dataOf(policies.result) ?? []
  const instRows = dataOf(installments.result) ?? []
  const netDue = Math.round((fee.amountDue - fee.discount) * 100) / 100

  const [policyId, setPolicyId] = useState(fee.discountPolicyId ?? '')
  const [adHocDiscount, setAdHocDiscount] = useState(String(fee.discount || ''))
  const [reason, setReason] = useState(fee.discountReason ?? '')
  const [tranches, setTranches] = useState(3)
  const [firstDueDate, setFirstDueDate] = useState(new Date().toISOString().slice(0, 10))

  async function applyDiscount(event: FormEvent) {
    event.preventDefault()
    const done = await writer.run(async () => {
      expectData(
        await api.applyStudentFeeDiscountAction({
          studentFeeId: fee.id,
          data: policyId
            ? { discountPolicyId: policyId, discountReason: reason.trim() || null }
            : { discountPolicyId: null, discount: Number(adHocDiscount || 0), discountReason: reason.trim() || null },
        }),
      )
    }, 'Remise appliquée')
    if (done) onChanged()
  }

  async function generateInstallments(event: FormEvent) {
    event.preventDefault()
    const plan = splitIntoInstallments(netDue, tranches, firstDueDate)
    const done = await writer.run(async () => {
      expectData(await api.setFeeInstallmentsAction({ studentFeeId: fee.id, installments: plan }))
    }, 'Échéancier enregistré')
    if (done) {
      installments.reload()
      onChanged()
    }
  }

  return (
    <Drawer
      title={`${fee.feeStructure.name}`}
      subtitle={`Net à payer : ${formatAmount(netDue)} · Payé : ${formatAmount(fee.paidAmount)}`}
      onClose={onClose}
    >
      <div className="space-y-8">
        <form onSubmit={applyDiscount} className="space-y-4">
          <h3 className="text-sm font-semibold">Remise</h3>
          <Field label="Politique de remise (optionnel)">
            <select className={selectClass} value={policyId} onChange={(e) => setPolicyId(e.target.value)}>
              <option value="">Remise libre (ad hoc)</option>
              {policyRows.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.kind === 'PERCENT' ? `${p.value} %` : formatAmount(p.value)})
                </option>
              ))}
            </select>
          </Field>
          {!policyId && (
            <Field label="Montant de remise">
              <input
                className={inputClass}
                type="number"
                min={0}
                max={fee.amountDue}
                value={adHocDiscount}
                onChange={(e) => setAdHocDiscount(e.target.value)}
              />
            </Field>
          )}
          <Field label="Justification">
            <input className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <button className={buttonClass} disabled={writer.busy}>
            {writer.busy ? <Spinner size={14} /> : <Icon name="check" />}
            Appliquer la remise
          </button>
        </form>

        <section className="space-y-4 border-t border-[var(--border)] pt-6">
          <h3 className="text-sm font-semibold">Échéancier ({instRows.length})</h3>
          {instRows.length > 0 && (
            <ul className="divide-y divide-[var(--border)] text-sm">
              {instRows.map((inst) => (
                <li key={inst.id} className="flex items-center justify-between py-2">
                  <span>
                    <span className="font-medium">{inst.label}</span>
                    <span className="ml-2 text-xs text-[var(--muted)]">{formatIsoDate(inst.dueDate)}</span>
                  </span>
                  <span className="tabular-nums">
                    {formatAmount(inst.paidAmount)} / {formatAmount(inst.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={generateInstallments} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Nombre de tranches">
                <input
                  className={inputClass}
                  type="number"
                  min={1}
                  max={12}
                  value={tranches}
                  onChange={(e) => setTranches(Number(e.target.value))}
                />
              </Field>
              <Field label="Première échéance">
                <input
                  className={inputClass}
                  type="date"
                  value={firstDueDate}
                  onChange={(e) => setFirstDueDate(e.target.value)}
                  required
                />
              </Field>
            </div>
            <button className={secondaryButtonClass} disabled={writer.busy || netDue <= 0}>
              Générer l’échéancier ({formatAmount(netDue)})
            </button>
          </form>
        </section>

        <FormError message={writer.error} />
      </div>
    </Drawer>
  )
}
