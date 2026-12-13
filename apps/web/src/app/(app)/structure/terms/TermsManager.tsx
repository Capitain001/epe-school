'use client'

import EntityManager from '@/components/structure/EntityManager'
import { formatDate, text, toDateInput } from '@/components/structure/values'
import type { GetAcademicYearsDto } from '@/services/academic-year'
import { createTermAction, deleteTermAction, updateTermAction, type GetTermsDto } from '@/services/term'

function getTermDefaults(terms: GetTermsDto, academicYearId?: string) {
  const yearTerms = academicYearId ? terms.filter((term) => term.academicYearId === academicYearId) : []
  const latestTerm = yearTerms.reduce<GetTermsDto[number] | null>(
    (latest, term) => (!latest || term.endDate.getTime() > latest.endDate.getTime() ? term : latest),
    null,
  )
  const nextStartDate = latestTerm ? new Date(latestTerm.endDate) : undefined
  nextStartDate?.setUTCDate(nextStartDate.getUTCDate() + 1)
  const nameNumber = latestTerm?.name.trim().match(/^(.*?)(\d+)$/)

  return {
    name: nameNumber ? `${nameNumber[1]}${Number(nameNumber[2]) + 1}` : `Trimestre ${yearTerms.length + 1}`,
    startDate: nextStartDate ? toDateInput(nextStartDate) : '',
  }
}

export default function TermsManager({ terms, years }: { terms: GetTermsDto; years: GetAcademicYearsDto }) {
  const yearById = new Map(years.map((year) => [year.id, year]))
  const currentYear = years.find((year) => year.isCurrent)
  const defaultTermValues = getTermDefaults(terms, currentYear?.id)
  const sorted = [...terms].sort(
    (a, b) =>
      (yearById.get(b.academicYearId)?.startDate.getTime() ?? 0) - (yearById.get(a.academicYearId)?.startDate.getTime() ?? 0) ||
      a.startDate.getTime() - b.startDate.getTime() ||
      a.endDate.getTime() - b.endDate.getTime(),
  )

  return (
    <EntityManager
      title="Périodes"
      singular="une période"
      emptyText="Aucune période n’a encore été créée."
      items={sorted}
      columns={[
        { header: 'Période', cell: (t) => t.name },
        { header: 'Année', cell: (t) => yearById.get(t.academicYearId)?.name ?? '—', className: 'text-muted-foreground' },
        { header: 'Début', cell: (t) => formatDate(t.startDate), className: 'text-muted-foreground' },
        { header: 'Fin', cell: (t) => formatDate(t.endDate), className: 'text-muted-foreground' },
      ]}
      fields={[
        {
          name: 'academicYearId',
          label: 'Année scolaire',
          type: 'select',
          hideLabel: true,
          required: true,
          createOnly: true,
          secondary: true,
          defaultValue: currentYear?.id,
          options: years.map((y) => ({ value: y.id, label: y.name })),
          onValueChange: (academicYearId, values) => ({
            ...values,
            ...getTermDefaults(terms, academicYearId),
          }),
        },
        { name: 'name', label: 'Nom (ex. Trimestre 1)', required: true, maxLength: 100, fullWidth: true, defaultValue: defaultTermValues.name },
        { name: 'startDate', label: 'Date de début', type: 'date', required: true, defaultValue: defaultTermValues.startDate },
        { name: 'endDate', label: 'Date de fin', type: 'date', required: true },
      ]}
      describe={(term) => ({
        title: term.name,
        subtitle: `${yearById.get(term.academicYearId)?.name ?? ''} · ${formatDate(term.startDate)} – ${formatDate(term.endDate)}`,
      })}
      toValues={(term) => ({ name: term.name, startDate: toDateInput(term.startDate), endDate: toDateInput(term.endDate) })}
      onCreate={(v) =>
        createTermAction({ academicYearId: v.academicYearId, name: text(v.name), startDate: v.startDate, endDate: v.endDate })
      }
      onUpdate={(id, v) =>
        updateTermAction({ termId: id, data: { name: text(v.name), startDate: v.startDate, endDate: v.endDate } })
      }
      onDelete={(id) => deleteTermAction({ termId: id })}
    />
  )
}
