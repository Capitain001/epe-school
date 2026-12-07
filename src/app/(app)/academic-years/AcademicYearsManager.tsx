'use client'

import { Plus } from 'lucide-react'
import { useState } from 'react'
import { BUTTON_OUTLINE, BUTTON_PRIMARY, EmptyState, PageHeader, Table, Td, Th } from '@/components/app/ui'
import ReusableDialog from '@/components/app/ReusableDialog'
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
  const [formOpen, setFormOpen] = useState(false)
  const [currentPendingId, setCurrentPendingId] = useState<string | null>(null)

  function closeForm() {
    setFormOpen(false)
    setError(null)
  }

  function openForm() {
    setFormOpen(true)
    setError(null)
  }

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
      closeForm()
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
    <>
      <PageHeader
        title="Années scolaires"
        description="Périodes de l’établissement et année en cours."
      />

      <div className="mt-6 flex justify-end">
        <button type="button" className={BUTTON_PRIMARY} onClick={openForm} disabled={formOpen}>
          <Plus aria-hidden className="size-4" />
          Ajouter
        </button>
      </div>

      <ReusableDialog
        open={formOpen}
        title="Ajouter une année scolaire"
        onClose={closeForm}
        closeDisabled={pending}
      >
        <form onSubmit={createYear} className="mt-5 grid gap-5 border-y border-border py-6 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field
              id="name"
              label="Nom (ex. 2026-2027)"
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
          <div aria-live="polite" className="sm:col-span-2">
            <FormError message={error} />
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" className={`${BUTTON_PRIMARY} h-10 px-4`} disabled={pending}>
              {pending ? 'Enregistrement…' : 'Enregistrer'}
            </button>
            <button
              type="button"
              className={`${BUTTON_OUTLINE} h-10 px-4`}
              onClick={closeForm}
              disabled={pending}
            >
              Annuler
            </button>
          </div>
        </form>
      </ReusableDialog>

      {!formOpen && error && (
        <div className="mt-4">
          <FormError message={error} />
        </div>
      )}

      <div className="mt-5">
        {years.length === 0 ? (
          <EmptyState>Aucune année scolaire n’a encore été créée.</EmptyState>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Année</Th>
                <Th>Début</Th>
                <Th>Fin</Th>
                <Th>Statut</Th>
                <Th className="w-0 pr-0">
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {years.map((year) => (
                <tr key={year.id}>
                  <Td className="font-medium">{year.name}</Td>
                  <Td className="text-muted-foreground">{formatDate(year.startDate)}</Td>
                  <Td className="text-muted-foreground">{formatDate(year.endDate)}</Td>
                  <Td>
                    {year.isCurrent ? (
                      <span className="inline-flex items-center gap-2 text-foreground">
                        <span aria-hidden className="size-1.5 bg-emerald-500" />
                        En cours
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </Td>
                  <Td className="pr-0 text-right">
                    {!year.isCurrent && (
                      <button
                        type="button"
                        className="h-8 rounded-xs px-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
                        onClick={() => void setCurrent(year.id)}
                        disabled={currentPendingId !== null}
                      >
                        {currentPendingId === year.id ? 'Activation…' : 'Définir en cours'}
                      </button>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </>
  )
}
