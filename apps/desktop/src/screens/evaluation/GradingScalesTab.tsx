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
  secondaryButtonClass,
  selectClass,
  Spinner,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { formatHonorsSummary, STANDARD_SCALE_20 } from '../../lib/evaluationLot5'
import { dataOf, expectData, useActionRunner, useApiData } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>

/** Échelles de notation (`GradingScale`) : barème (/20, /10) et mentions par cycle ou par défaut. */
export function GradingScalesTab({ api }: { api: Api }) {
  const scales = useApiData(() => api.getGradingScalesAction(), [api])
  const cycles = useApiData(() => api.getCyclesAction(), [api])
  const writer = useActionRunner()

  const [form, setForm] = useState({
    name: '',
    cycleId: '',
    maxScore: '20',
    passMark: '10',
  })

  const rows = dataOf(scales.result)
  const cycleRows = dataOf(cycles.result) ?? []

  if (scales.offline) return <OfflineNotice onRetry={scales.reload} />
  if (!rows) return <LoadingList rows={4} />

  async function applyStandard20() {
    const done = await writer.run(async () => {
      expectData(await api.createGradingScaleAction({ ...STANDARD_SCALE_20, cycleId: null }))
    }, 'Barème standard /20 créé')
    if (done) scales.reload()
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const maxScore = Number(form.maxScore)
    const passMark = Number(form.passMark)
    const done = await writer.run(async () => {
      expectData(
        await api.createGradingScaleAction({
          name: form.name,
          cycleId: form.cycleId || null,
          maxScore,
          passMark,
          honors: maxScore === 20 ? STANDARD_SCALE_20.honors : [],
        }),
      )
    }, 'Barème créé')
    if (done) {
      setForm({ name: '', cycleId: '', maxScore: '20', passMark: '10' })
      scales.reload()
    }
  }

  async function remove(gradingScaleId: string) {
    const done = await writer.run(async () => {
      expectData(await api.deleteGradingScaleAction({ gradingScaleId }))
    }, 'Barème supprimé')
    if (done) scales.reload()
  }

  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Nom">
            <input
              className={inputClass}
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Barème Collège /20"
              required
            />
          </Field>
          <Field label="Cycle (vide = défaut école)">
            <select
              className={selectClass}
              value={form.cycleId}
              onChange={(e) => setForm((f) => ({ ...f, cycleId: e.target.value }))}
            >
              <option value="">Défaut de l’école</option>
              {cycleRows.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Barème max">
            <input
              className={inputClass}
              type="number"
              min={1}
              step={1}
              value={form.maxScore}
              onChange={(e) => setForm((f) => ({ ...f, maxScore: e.target.value }))}
              required
            />
          </Field>
          <Field label="Note de passage">
            <input
              className={inputClass}
              type="number"
              min={0}
              step={0.5}
              value={form.passMark}
              onChange={(e) => setForm((f) => ({ ...f, passMark: e.target.value }))}
              required
            />
          </Field>
        </div>

        <FormError message={writer.error} />

        <div className="flex flex-wrap items-center gap-3">
          <button className={buttonClass} disabled={writer.busy || !form.name.trim()}>
            {writer.busy ? <Spinner size={14} /> : <Icon name="plus" />}
            Ajouter le barème
          </button>
          {rows.length === 0 && (
            <button type="button" className={secondaryButtonClass} disabled={writer.busy} onClick={applyStandard20}>
              Créer le barème standard /20 (avec mentions)
            </button>
          )}
        </div>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          icon="sliders"
          title="Aucun barème configuré"
          hint="Créez le barème par défaut de l’école (/20 ou /10) et éventuellement un barème spécifique par cycle."
        />
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[var(--muted)]">
              <th className="py-2 font-normal">Barème</th>
              <th className="font-normal">Portée</th>
              <th className="font-normal">Note max / Passage</th>
              <th className="font-normal">Mentions</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id} className="border-t border-[var(--border)]">
                <td className="py-2 font-medium">{s.name}</td>
                <td>{s.cycle ? <Badge tone="accent">{s.cycle.name}</Badge> : <Badge>Défaut école</Badge>}</td>
                <td className="tabular-nums">/{s.maxScore} · passage {s.passMark}</td>
                <td className="text-xs text-[var(--muted)]">{formatHonorsSummary(s.honors)}</td>
                <td className="text-right">
                  <button type="button" className={dangerLinkClass} disabled={writer.busy} onClick={() => remove(s.id)}>
                    Supprimer
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
