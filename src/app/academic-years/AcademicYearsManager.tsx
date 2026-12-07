'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Field, FormError } from '@/components/auth/Field'
import {
  createAcademicYearAction,
  setCurrentAcademicYearAction,
  type GetAcademicYearsDto,
} from '@/services/academic-year'

type AcademicYear = GetAcademicYearsDto[number]

function sortYears(years: AcademicYear[]) {
  return [...years].sort(
    (left, right) =>
      Number(right.isCurrent) - Number(left.isCurrent) ||
      right.startDate.getTime() - left.startDate.getTime(),
  )
}

function formatDate(date: Date) {
  return date.toLocaleDateString('fr-FR', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export default function AcademicYearsManager({
  initialYears,
}: {
  initialYears: GetAcademicYearsDto
}) {
  const [years, setYears] = useState(() => sortYears(initialYears))
  const [name, setName] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [currentPendingId, setCurrentPendingId] = useState<string | null>(null)

  async function createYear(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    if (endDate <= startDate) {
      setError('La date de fin doit être postérieure à la date de début.')
      return
    }

    setPending(true)
    try {
      const result = await createAcademicYearAction({ name, startDate, endDate })
      if ('error' in result) {
        setError(result.error ?? 'Impossible de créer l’année scolaire.')
        return
      }

      setYears((current) => sortYears([...current, result.data]))
      setName('')
      setStartDate('')
      setEndDate('')
    } catch {
      setError('Connexion impossible. Réessayez.')
    } finally {
      setPending(false)
    }
  }

  async function setCurrent(academicYearId: string) {
    setCurrentPendingId(academicYearId)
    setError(null)
    try {
      const result = await setCurrentAcademicYearAction({ academicYearId })
      if ('error' in result) {
        setError(result.error ?? 'Impossible de définir l’année en cours.')
        return
      }

      setYears((current) =>
        sortYears(current.map((year) => ({ ...year, isCurrent: year.id === result.data.id }))),
      )
    } catch {
      setError('Connexion impossible. Réessayez.')
    } finally {
      setCurrentPendingId(null)
    }
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 md:py-12">
      <Link
        href="/dashboard"
        className="group inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground"
      >
        <span aria-hidden className="transition-transform group-hover:-translate-x-0.5">←</span>
        Retour au tableau de bord
      </Link>

      <header className="mt-6 border-b border-border pb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">Années scolaires</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Créez les périodes de votre établissement et choisissez l’année utilisée actuellement.
        </p>
      </header>

      <section aria-labelledby="add-year-title" className="mt-8">
        <h2 id="add-year-title" className="text-lg font-medium text-foreground">
          Ajouter une année
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Renseignez le nom et la période couverte.
        </p>

        <form onSubmit={createYear} className="mt-5 grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field
              id="name"
              label="Nom de l’année (ex. 2026-2027)"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={30}
              required
            />
          </div>
          <Field
            id="startDate"
            label="Date de début"
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            required
          />
          <Field
            id="endDate"
            label="Date de fin"
            type="date"
            min={startDate || undefined}
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
            required
          />
          <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
            <div aria-live="polite" className="min-h-5 sm:flex-1">
              <FormError message={error} />
            </div>
            <button
              type="submit"
              className="inline-flex h-10 w-full items-center justify-center rounded-xs bg-foreground px-5 text-sm font-medium text-background transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:pointer-events-none disabled:opacity-50 sm:w-auto"
              disabled={pending}
            >
              {pending ? 'Enregistrement…' : 'Créer l’année'}
            </button>
          </div>
        </form>
      </section>

      <section aria-labelledby="years-title" className="mt-10 border-t border-border pt-8">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="years-title" className="text-lg font-medium text-foreground">
            Années enregistrées
          </h2>
          {years.length > 0 && (
            <span className="text-sm tabular-nums text-muted-foreground">
              {years.length} {years.length > 1 ? 'années' : 'année'}
            </span>
          )}
        </div>

        {years.length === 0 ? (
          <div className="mt-4 rounded-xs border border-dashed border-border px-6 py-10 text-center">
            <p className="text-sm font-medium text-foreground">Aucune année scolaire</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Ajoutez votre première année avec le formulaire ci-dessus.
            </p>
          </div>
        ) : (
          <ul className="mt-4 grid gap-3">
            {years.map((year) => (
              <li
                key={year.id}
                className={
                  'flex flex-col gap-4 rounded-xs border p-4 transition-colors sm:flex-row sm:items-center sm:justify-between md:p-5 ' +
                  (year.isCurrent
                    ? 'border-foreground/60 bg-foreground/[0.03]'
                    : 'border-border hover:border-foreground/30')
                }
              >
                <div className="min-w-0">
                  <h3 className="truncate text-base font-medium text-foreground">{year.name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Du {formatDate(year.startDate)} au {formatDate(year.endDate)}
                  </p>
                </div>

                {year.isCurrent ? (
                  <span className="inline-flex w-fit shrink-0 items-center gap-2 rounded-xs border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground">
                    <span aria-hidden className="size-1.5 rounded-xs bg-emerald-500" />
                    Année en cours
                  </span>
                ) : (
                  <button
                    type="button"
                    className="inline-flex h-9 shrink-0 items-center justify-center rounded-xs border border-border px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:pointer-events-none disabled:opacity-50"
                    onClick={() => void setCurrent(year.id)}
                    disabled={currentPendingId !== null}
                  >
                    {currentPendingId === year.id ? 'Activation…' : 'Définir comme année en cours'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}