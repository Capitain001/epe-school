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
  Spinner,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { nextPeriodOrder, STANDARD_TIME_PERIODS } from '../../lib/timetableLot3'
import { dataOf, expectData, useActionRunner, useApiData } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>

/** Grille horaire de l'école (`TimePeriod`) : périodes de cours et pauses. */
export function TimePeriodsTab({ api, onChanged }: { api: Api; onChanged: () => void }) {
  const periods = useApiData(() => api.getTimePeriodsAction(), [api])
  const writer = useActionRunner()

  const rows = dataOf(periods.result)
  const [form, setForm] = useState({ label: '', startTime: '', endTime: '', isBreak: false })

  if (periods.offline) return <OfflineNotice onRetry={periods.reload} />
  if (!rows) return <LoadingList rows={4} />

  async function applyStandardGrid() {
    const done = await writer.run(async () => {
      for (const preset of STANDARD_TIME_PERIODS) {
        expectData(await api.createTimePeriodAction(preset))
      }
    }, 'Grille standard créée')
    if (done) {
      periods.reload()
      onChanged()
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const order = nextPeriodOrder(rows ?? [])
    const done = await writer.run(async () => {
      expectData(
        await api.createTimePeriodAction({
          label: form.label,
          order,
          startTime: form.startTime,
          endTime: form.endTime,
          isBreak: form.isBreak,
        }),
      )
    }, 'Période ajoutée')
    if (done) {
      setForm({ label: '', startTime: form.endTime, endTime: '', isBreak: false })
      periods.reload()
      onChanged()
    }
  }

  async function remove(timePeriodId: string) {
    const done = await writer.run(async () => {
      expectData(await api.deleteTimePeriodAction({ timePeriodId }))
    }, 'Période supprimée')
    if (done) {
      periods.reload()
      onChanged()
    }
  }

  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Libellé (ex. M1, Récréation)">
            <input
              className={inputClass}
              value={form.label}
              onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
              required
            />
          </Field>
          <Field label="Début">
            <input
              className={inputClass}
              type="time"
              value={form.startTime}
              onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))}
              required
            />
          </Field>
          <Field label="Fin">
            <input
              className={inputClass}
              type="time"
              value={form.endTime}
              onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))}
              required
            />
          </Field>
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.isBreak}
                onChange={(e) => setForm((f) => ({ ...f, isBreak: e.target.checked }))}
              />
              Pause / récréation
            </label>
          </div>
        </div>

        <FormError message={writer.error} />

        <div className="flex flex-wrap items-center gap-3">
          <button className={buttonClass} disabled={writer.busy || !form.label.trim() || !form.startTime || !form.endTime}>
            {writer.busy ? <Spinner size={14} /> : <Icon name="plus" />}
            Ajouter la période
          </button>
          {rows.length === 0 && (
            <button type="button" className={secondaryButtonClass} disabled={writer.busy} onClick={applyStandardGrid}>
              Créer la grille standard (M1–M4, Récréation, S1–S2)
            </button>
          )}
        </div>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          icon="clock"
          title="Aucune période horaire"
          hint="Définissez la grille horaire de l’école (ou créez la grille standard en un clic) avant de placer des créneaux."
        />
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[var(--muted)]">
              <th className="w-16 py-2 font-normal">Ordre</th>
              <th className="font-normal">Libellé</th>
              <th className="font-normal">Horaire</th>
              <th className="font-normal">Type</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className="border-t border-[var(--border)]">
                <td className="py-2 tabular-nums text-[var(--muted)]">{p.order}</td>
                <td className="font-medium">{p.label}</td>
                <td className="tabular-nums">{p.startTime} – {p.endTime}</td>
                <td>{p.isBreak ? <Badge tone="warning">Pause</Badge> : <Badge tone="accent">Cours</Badge>}</td>
                <td className="text-right">
                  <button type="button" className={dangerLinkClass} disabled={writer.busy} onClick={() => remove(p.id)}>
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
