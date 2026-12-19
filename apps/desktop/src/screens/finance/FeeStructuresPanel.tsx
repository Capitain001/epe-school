import { useState, type FormEvent } from 'react'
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
  selectClass,
  Spinner,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { DISCOUNT_KIND_LABEL, formatAmount, type DiscountKind } from '../../lib/financeLot6'
import { dataOf, expectData, useActionRunner, useApiData } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>

/** Structures tarifaires (`FeeStructure`) et politiques de remise (`DiscountPolicy`). */
export function FeeStructuresPanel({
  api,
  academicYearId,
}: {
  api: Api
  academicYearId: string | null
}) {
  const structures = useApiData(() => api.getFeeStructuresAction(academicYearId ?? undefined), [api, academicYearId])
  const policies = useApiData(() => api.getDiscountPoliciesAction(), [api])
  const levels = useApiData(() => api.getGradeLevelsAction(), [api])
  const writer = useActionRunner()

  const [feeForm, setFeeForm] = useState({ name: '', gradeLevelId: '', amount: '' })
  const [policyForm, setPolicyForm] = useState({ name: '', kind: 'PERCENT' as DiscountKind, value: '' })

  const feeRows = dataOf(structures.result)
  const policyRows = dataOf(policies.result)
  const levelRows = dataOf(levels.result) ?? []

  if (structures.offline || policies.offline) {
    return <OfflineNotice onRetry={() => { structures.reload(); policies.reload() }} />
  }
  if (!feeRows || !policyRows) return <LoadingList rows={5} />

  async function submitFee(event: FormEvent) {
    event.preventDefault()
    if (!academicYearId) return
    const done = await writer.run(async () => {
      expectData(
        await api.createFeeStructureAction({
          academicYearId,
          gradeLevelId: feeForm.gradeLevelId || null,
          seriesId: null,
          name: feeForm.name,
          amount: Number(feeForm.amount),
        }),
      )
    }, 'Tarif créé')
    if (done) {
      setFeeForm({ name: '', gradeLevelId: '', amount: '' })
      structures.reload()
    }
  }

  async function removeFee(feeStructureId: string) {
    const done = await writer.run(async () => {
      expectData(await api.removeFeeStructureAction({ feeStructureId }))
    }, 'Tarif supprimé')
    if (done) structures.reload()
  }

  async function submitPolicy(event: FormEvent) {
    event.preventDefault()
    const done = await writer.run(async () => {
      expectData(
        await api.createDiscountPolicyAction({
          name: policyForm.name,
          kind: policyForm.kind,
          value: Number(policyForm.value),
        }),
      )
    }, 'Politique de remise créée')
    if (done) {
      setPolicyForm({ name: '', kind: 'PERCENT', value: '' })
      policies.reload()
    }
  }

  async function removePolicy(discountPolicyId: string) {
    const done = await writer.run(async () => {
      expectData(await api.removeDiscountPolicyAction({ discountPolicyId }))
    }, 'Politique supprimée')
    if (done) policies.reload()
  }

  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          Structures tarifaires <Badge>{feeRows.length}</Badge>
        </h3>

        <form onSubmit={submitFee} className="grid gap-4 sm:grid-cols-4">
          <Field label="Libellé">
            <input
              className={inputClass}
              value={feeForm.name}
              onChange={(e) => setFeeForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Scolarité 6e, Inscription…"
              required
            />
          </Field>
          <Field label="Niveau (vide = toute l’école)">
            <select
              className={selectClass}
              value={feeForm.gradeLevelId}
              onChange={(e) => setFeeForm((f) => ({ ...f, gradeLevelId: e.target.value }))}
            >
              <option value="">Toute l’école</option>
              {levelRows.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </Field>
          <Field label="Montant">
            <input
              className={inputClass}
              type="number"
              min={1}
              step={1}
              value={feeForm.amount}
              onChange={(e) => setFeeForm((f) => ({ ...f, amount: e.target.value }))}
              required
            />
          </Field>
          <div className="flex items-end">
            <button
              className={buttonClass}
              disabled={writer.busy || !academicYearId || !feeForm.name.trim() || !feeForm.amount}
            >
              {writer.busy ? <Spinner size={14} /> : <Icon name="plus" />}
              Ajouter
            </button>
          </div>
        </form>

        {feeRows.length === 0 ? (
          <EmptyState icon="book" title="Aucun tarif défini" hint="Les tarifs définis ici sont automatiquement attribués aux élèves lors de l’admission." />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[var(--muted)]">
                <th className="py-2 font-normal">Tarif</th>
                <th className="font-normal">Niveau</th>
                <th className="text-right font-normal">Montant</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {feeRows.map((f) => (
                <tr key={f.id} className="border-t border-[var(--border)]">
                  <td className="py-2 font-medium">{f.name}</td>
                  <td className="text-[var(--muted)]">{f.gradeLevel?.name ?? 'Commun école'}</td>
                  <td className="text-right tabular-nums font-medium">{formatAmount(f.amount)}</td>
                  <td className="text-right">
                    <button type="button" className={dangerLinkClass} disabled={writer.busy} onClick={() => removeFee(f.id)}>
                      Retirer
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="space-y-4 border-t border-[var(--border)] pt-6">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          Politiques de remise <Badge>{policyRows.length}</Badge>
        </h3>

        <form onSubmit={submitPolicy} className="grid gap-4 sm:grid-cols-4">
          <Field label="Nom">
            <input
              className={inputClass}
              value={policyForm.name}
              onChange={(e) => setPolicyForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Fratrie -10 %, Bourse…"
              required
            />
          </Field>
          <Field label="Type">
            <select
              className={selectClass}
              value={policyForm.kind}
              onChange={(e) => setPolicyForm((f) => ({ ...f, kind: e.target.value as DiscountKind }))}
            >
              {Object.entries(DISCOUNT_KIND_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <Field label={policyForm.kind === 'PERCENT' ? 'Pourcentage (0–100)' : 'Montant fixe'}>
            <input
              className={inputClass}
              type="number"
              min={0}
              max={policyForm.kind === 'PERCENT' ? 100 : undefined}
              step={1}
              value={policyForm.value}
              onChange={(e) => setPolicyForm((f) => ({ ...f, value: e.target.value }))}
              required
            />
          </Field>
          <div className="flex items-end">
            <button className={buttonClass} disabled={writer.busy || !policyForm.name.trim() || !policyForm.value}>
              {writer.busy ? <Spinner size={14} /> : <Icon name="plus" />}
              Ajouter
            </button>
          </div>
        </form>

        {policyRows.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">Aucune politique de remise configurée.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[var(--muted)]">
                <th className="py-2 font-normal">Politique</th>
                <th className="font-normal">Valeur</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {policyRows.map((p) => (
                <tr key={p.id} className="border-t border-[var(--border)]">
                  <td className="py-2 font-medium">{p.name}</td>
                  <td className="tabular-nums text-[var(--muted)]">
                    {p.kind === 'PERCENT' ? `${p.value} %` : formatAmount(p.value)}
                  </td>
                  <td className="text-right">
                    <button type="button" className={dangerLinkClass} disabled={writer.busy} onClick={() => removePolicy(p.id)}>
                      Retirer
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <FormError message={writer.error} />
    </div>
  )
}
