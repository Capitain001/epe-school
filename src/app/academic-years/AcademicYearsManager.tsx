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
  return date.toLocaleDateString('fr-FR', { timeZone: 'UTC' })
}

export default function AcademicYearsManager({
  initialYears,
}: {
  initialYears: GetAcademicYearsDto
}) {
  const [years, setYears] = useState(initialYears)
  const [name, setName] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [currentPendingId, setCurrentPendingId] = useState<string | null>(null)

  async function createYear(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError(null)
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
    <main className="mx-auto w-full max-w-3xl px-6 py-10">
      <Link href="/dashboard" className="text-sm underline underline-offset-4">
        Retour au tableau de bord
      </Link>
      <h1 className="mt-6 text-2xl font-semibold tracking-tight text-foreground">Années scolaires</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Créez les périodes de votre établissement et choisissez l’année utilisée actuellement.
      </p>

      <section className="mt-8 grid gap-5 rounded-sm border border-border p-5">
        <h2 className="text-lg font-medium text-foreground">Ajouter une année</h2>
        <form onSubmit={createYear} className="grid gap-5 sm:grid-cols-2">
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
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
            required
          />
          <div className="sm:col-span-2">
            <FormError message={error} />
            <button
              type="submit"
              className="mt-2 inline-flex h-10 items-center justify-center rounded-xs bg-foreground px-4 text-sm font-medium text-background disabled:pointer-events-none disabled:opacity-50"
              disabled={pending}
            >
              {pending ? 'Enregistrement…' : 'Créer l’année'}
            </button>
          </div>
        </form>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-medium text-foreground">Années enregistrées</h2>
        {years.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Aucune année scolaire n’a encore été créée.</p>
        ) : (
          <ul className="mt-4 grid gap-3">
            {years.map((year) => (
              <li
                key={year.id}
                className="flex flex-col gap-3 rounded-sm border border-border p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <h3 className="font-medium text-foreground">{year.name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {formatDate(year.startDate)} – {formatDate(year.endDate)}
                  </p>
                </div>
                {year.isCurrent ? (
                  <span className="text-sm font-medium text-foreground">Année en cours</span>
                ) : (
                  <button
                    type="button"
                    className="inline-flex h-9 items-center justify-center rounded-xs border border-border px-3 text-sm font-medium text-foreground disabled:pointer-events-none disabled:opacity-50"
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
