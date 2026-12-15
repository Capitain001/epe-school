import { useState, type FormEvent } from 'react'
import { buttonClass, dangerLinkClass, Field, FormError, inputClass, linkButtonClass } from '@epe/client/ui'
import type { createApi } from '../lib/api'
import { formatIsoDate, splitYearIntoPeriods, suggestAcademicYearDates, type PeriodKind } from '../lib/academicCalendar'
import { dataOf, expectData, useActionRunner, useApiData } from '../lib/useApiData'

type Api = ReturnType<typeof createApi>

/** Années scolaires et leurs périodes (trimestres ou semestres). */
export function YearScreen({ api }: { api: Api }) {
  const years = useApiData(() => api.getAcademicYearsAction(), [api])
  const rows = dataOf(years.result)
  const current = rows?.find((year) => year.isCurrent) ?? null
  const terms = useApiData(() => (current ? api.getTermsAction(current.id) : Promise.resolve(null)), [api, current?.id])
  const termRows = dataOf(terms.result) ?? []
  const writer = useActionRunner()
  const [form, setForm] = useState(suggestAcademicYearDates(new Date()))

  const reloadAll = () => {
    years.reload()
    terms.reload()
  }

  async function createYear(event: FormEvent) {
    event.preventDefault()
    if (await writer.run(async () => expectData(await api.createAcademicYearAction(form)))) reloadAll()
  }

  async function makeCurrent(academicYearId: string) {
    if (await writer.run(async () => expectData(await api.setCurrentAcademicYearAction({ academicYearId })))) reloadAll()
  }

  async function createPeriods(kind: PeriodKind) {
    if (!current) return
    const periods = splitYearIntoPeriods(current.startDate, current.endDate, kind)
    await writer.run(async () => {
      for (const period of periods) expectData(await api.createTermAction({ academicYearId: current.id, ...period }))
    })
    terms.reload()
  }

  async function removeTerm(termId: string) {
    if (await writer.run(async () => expectData(await api.deleteTermAction({ termId })))) terms.reload()
  }

  return (
    <div className="space-y-8">
      <FormError message={writer.error} />
      {years.offline && <p className="text-sm text-[var(--muted)]">Serveur injoignable.</p>}

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Années scolaires</h2>
        {rows && rows.length === 0 && <p className="text-sm text-[var(--muted)]">Aucune année scolaire. Créez la première ci-dessous.</p>}
        {rows && rows.length > 0 && (
          <table className="w-full text-sm">
            <tbody>
              {rows.map((year) => (
                <tr key={year.id} className="border-t border-[var(--border)]">
                  <td className="py-2">{year.name}</td>
                  <td className="text-[var(--muted)]">{formatIsoDate(year.startDate)} – {formatIsoDate(year.endDate)}</td>
                  <td className="text-right">
                    {year.isCurrent ? (
                      <span className="font-medium">En cours</span>
                    ) : (
                      <button className={linkButtonClass} disabled={writer.busy} onClick={() => makeCurrent(year.id)}>
                        Définir en cours
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <form onSubmit={createYear} className="flex flex-wrap items-end gap-4 pt-2">
          <Field label="Début">
            <input className={inputClass} type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} required />
          </Field>
          <Field label="Fin">
            <input className={inputClass} type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} required />
          </Field>
          <button className={buttonClass} disabled={writer.busy}>Créer l’année</button>
        </form>
      </section>

      {current && (
        <section className="space-y-3">
          <h2 className="text-sm font-medium">Périodes de {current.name}</h2>
          {termRows.length === 0 ? (
            <div className="space-y-3">
              <p className="text-sm text-[var(--muted)]">Aucune période. Découpez l’année en un clic :</p>
              <div className="flex gap-3">
                <button className={buttonClass} disabled={writer.busy} onClick={() => createPeriods('TRIMESTER')}>3 trimestres</button>
                <button className={buttonClass} disabled={writer.busy} onClick={() => createPeriods('SEMESTER')}>2 semestres</button>
              </div>
            </div>
          ) : (
            <table className="w-full text-sm">
              <tbody>
                {termRows.map((term) => (
                  <tr key={term.id} className="border-t border-[var(--border)]">
                    <td className="py-2">{term.name}</td>
                    <td className="text-[var(--muted)]">{formatIsoDate(term.startDate)} – {formatIsoDate(term.endDate)}</td>
                    <td className="text-right">
                      <button className={dangerLinkClass} disabled={writer.busy} onClick={() => removeTerm(term.id)}>Supprimer</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </div>
  )
}
