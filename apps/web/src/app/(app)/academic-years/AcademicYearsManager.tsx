'use client'

import { Plus, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { BUTTON_OUTLINE, BUTTON_PRIMARY, EmptyState, PageHeader, Table, Td, Th } from '@/components/app/ui'
import ReusableDialog from '@/components/app/ReusableDialog'
import { Field, FormError } from '@/components/auth/Field'
import { toDateInput } from '@/components/structure/values'
import {
  createAcademicYearAction,
  setCurrentAcademicYearAction,
  updateAcademicYearAction,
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

function getYearSuffix(year: AcademicYear) {
  const generatedName = `${year.startDate.getUTCFullYear()}-${year.endDate.getUTCFullYear()}`
  return year.name.startsWith(generatedName) ? year.name.slice(generatedName.length).trim() : ''
}

function AcademicYearDetailsDrawer({
  year,
  error,
  pending,
  onClose,
  onEdit,
  onSetCurrent,
}: {
  year: AcademicYear
  error: string | null
  pending: boolean
  onClose: () => void
  onEdit: () => void
  onSetCurrent: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    dialog.showModal()
    dialog.querySelector<HTMLButtonElement>('[data-drawer-close]')?.focus({ preventScroll: true })

    return () => {
      if (dialog.open) dialog.close()
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden border-0 bg-transparent p-0 text-foreground backdrop:bg-foreground/30"
    >
      <div className="absolute inset-x-0 bottom-0 flex h-dvh flex-col overflow-y-auto bg-background md:inset-y-0 md:left-auto md:right-0 md:w-[28rem] md:border-l md:border-border">
        <header className="flex items-center justify-between gap-4 border-b border-border px-6 py-4">
          <h2 id={titleId} className="min-w-0 text-lg font-semibold">
            {year.name}
          </h2>
          <button
            type="button"
            aria-label="Fermer"
            data-drawer-close
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-xs text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-foreground"
            onClick={onClose}
          >
            <X aria-hidden className="size-4" />
          </button>
        </header>

        <main className="flex-1 space-y-6 p-6">
          <dl className="space-y-5">
            <div>
              <dt className="text-sm text-muted-foreground">Date de début</dt>
              <dd className="mt-1 text-sm text-foreground">{formatDate(year.startDate)}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Date de fin</dt>
              <dd className="mt-1 text-sm text-foreground">{formatDate(year.endDate)}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Statut</dt>
              <dd className="mt-1 text-sm text-foreground">{year.isCurrent ? 'En cours' : 'Inactive'}</dd>
            </div>
          </dl>
          <FormError message={error} />
        </main>

        <footer className="flex flex-wrap gap-2 border-t border-border p-6">
          <button type="button" className={BUTTON_PRIMARY} onClick={onEdit} disabled={pending}>
            Modifier
          </button>
          {!year.isCurrent && (
            <button type="button" className={BUTTON_OUTLINE} onClick={onSetCurrent} disabled={pending}>
              {pending ? 'Activation…' : 'Définir en cours'}
            </button>
          )}
        </footer>
      </div>
    </dialog>
  )
}

export default function AcademicYearsManager({
  initialYears,
}: {
  initialYears: GetAcademicYearsDto
}) {
  const [years, setYears] = useState(() => sortYears(initialYears))
  const [suffix, setSuffix] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [editingYearId, setEditingYearId] = useState<string | null>(null)
  const [currentPendingId, setCurrentPendingId] = useState<string | null>(null)
  const [selectedYear, setSelectedYear] = useState<AcademicYear | null>(null)

  function closeForm() {
    setFormOpen(false)
    setEditingYearId(null)
    setError(null)
  }

  function openForm(year?: AcademicYear) {
    setEditingYearId(year?.id ?? null)
    setSuffix(year ? getYearSuffix(year) : '')
    setStartDate(year ? toDateInput(year.startDate) : '')
    setEndDate(year ? toDateInput(year.endDate) : '')
    setFormOpen(true)
    setError(null)
  }

  async function saveYear(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    if (endDate <= startDate) {
      setError('La date de fin doit être postérieure à la date de début.')
      return
    }

    setPending(true)
    try {
      const data = { suffix, startDate, endDate }
      const result = editingYearId
        ? await updateAcademicYearAction({ academicYearId: editingYearId, data })
        : await createAcademicYearAction(data)
      if ('error' in result) {
        setError(result.error ?? 'Impossible d’enregistrer l’année scolaire.')
        return
      }

      setYears((current) =>
        sortYears(
          editingYearId
            ? current.map((year) => (year.id === result.data.id ? result.data : year))
            : [...current, result.data],
        ),
      )
      setSuffix('')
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
      setSelectedYear((current) =>
        current ? { ...current, isCurrent: current.id === result.data.id } : current,
      )
    } catch {
      setError('Connexion impossible. Réessayez.')
    } finally {
      setCurrentPendingId(null)
    }
  }

  const generatedBaseName = startDate && endDate
    ? `${startDate.slice(0, 4)}-${endDate.slice(0, 4)}`
    : ''

  return (
    <>
      <PageHeader
        title="Années scolaires"
        description="Périodes de l’établissement et année en cours."
      />

      <div className="mt-6 flex justify-end">
        <button type="button" className={BUTTON_PRIMARY} onClick={() => openForm()} disabled={formOpen}>
          <Plus aria-hidden className="size-4" />
          Ajouter
        </button>
      </div>

      <ReusableDialog
        open={formOpen}
        title={editingYearId ? 'Modifier l’année scolaire' : 'Ajouter une année scolaire'}
        onClose={closeForm}
        closeDisabled={pending}
      >
        <form onSubmit={saveYear} className="mt-5 grid gap-5 py-6 sm:grid-cols-2">
          <div className="sm:col-span-2 flex flex-wrap items-center gap-1" aria-live="polite">
            <span className="text-sm font-medium text-foreground">Nom :</span>
            <span className="text-sm text-muted-foreground">{generatedBaseName || ''}</span>
            <input
              id="suffix"
              aria-label="Suffixe"
              value={suffix}
              onChange={(event) => setSuffix(event.target.value)}
              maxLength={20}
              placeholder=""
              className="h-6 w-12 rounded-none border-0 border-b border-border bg-transparent px-0 py-0 text-center text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-b-foreground focus-visible:ring-0"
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
              {pending ? 'Enregistrement…' : editingYearId ? 'Enregistrer les modifications' : 'Enregistrer'}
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

      {!formOpen && !selectedYear && error && (
        <div className="mt-4">
          <FormError message={error} />
        </div>
      )}

      {selectedYear && (
        <AcademicYearDetailsDrawer
          year={selectedYear}
          error={error}
          pending={currentPendingId === selectedYear.id}
          onClose={() => setSelectedYear(null)}
          onEdit={() => {
            setSelectedYear(null)
            openForm(selectedYear)
          }}
          onSetCurrent={() => void setCurrent(selectedYear.id)}
        />
      )}

      <div className="mt-5">
        {years.length === 0 ? (
          <EmptyState>Aucune année scolaire n’a encore été créée.</EmptyState>
        ) : (
          <Table className="min-w-0 sm:min-w-[32rem]">
            <thead>
              <tr>
                <Th>Année</Th>
                <Th className="hidden sm:table-cell">Début</Th>
                <Th className="hidden sm:table-cell">Fin</Th>
                <Th className="w-24 pr-0 text-right">Statut</Th>
              </tr>
            </thead>
            <tbody>
              {years.map((year) => (
                <tr
                  key={year.id}
                  tabIndex={0}
                  aria-label={`Afficher les détails de l’année ${year.name}`}
                  aria-haspopup="dialog"
                  className="cursor-pointer hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring"
                  onClick={() => {
                    setError(null)
                    setSelectedYear(year)
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      setError(null)
                      setSelectedYear(year)
                    }
                  }}
                >
                  <Td className="font-medium">{year.name}</Td>
                  <Td className="hidden text-muted-foreground sm:table-cell">{formatDate(year.startDate)}</Td>
                  <Td className="hidden text-muted-foreground sm:table-cell">{formatDate(year.endDate)}</Td>
                  <Td className="pr-0 text-right">
                    {year.isCurrent ? (
                      <span className="text-foreground">En cours</span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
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
