'use client'

import EntityManager from '@/components/structure/EntityManager'
import { formatDate, num, text, toDateInput } from '@/components/structure/values'
import type { GetAcademicYearsDto } from '@/services/academic-year'
import { createTermAction, deleteTermAction, updateTermAction, type GetTermsDto } from '@/services/term'

export default function TermsManager({ terms, years }: { terms: GetTermsDto; years: GetAcademicYearsDto }) {
  const yearById = new Map(years.map((year) => [year.id, year]))
  const sorted = [...terms].sort(
    (a, b) =>
      (yearById.get(b.academicYearId)?.startDate.getTime() ?? 0) - (yearById.get(a.academicYearId)?.startDate.getTime() ?? 0) ||
      a.order - b.order,
  )

  return (
    <EntityManager
      title="Périodes"
      singular="une période"
      emptyText="Aucune période n’a encore été créée."
      items={sorted}
      columns={[
        { header: 'Période', cell: (t) => `${t.order}. ${t.name}` },
        { header: 'Année', cell: (t) => yearById.get(t.academicYearId)?.name ?? '—', className: 'text-muted-foreground' },
        { header: 'Début', cell: (t) => formatDate(t.startDate), className: 'text-muted-foreground' },
        { header: 'Fin', cell: (t) => formatDate(t.endDate), className: 'text-muted-foreground' },
      ]}
      fields={[
        { name: 'academicYearId', label: 'Année scolaire', type: 'select', required: true, createOnly: true, options: years.map((y) => ({ value: y.id, label: y.name })) },
        { name: 'name', label: 'Nom (ex. Trimestre 1)', required: true, maxLength: 100 },
        { name: 'order', label: 'Numéro d’ordre', type: 'number', required: true, min: 1, step: 1 },
        { name: 'startDate', label: 'Date de début', type: 'date', required: true },
        { name: 'endDate', label: 'Date de fin', type: 'date', required: true },
      ]}
      describe={(term) => ({
        title: `${term.order}. ${term.name}`,
        subtitle: `${yearById.get(term.academicYearId)?.name ?? ''} · ${formatDate(term.startDate)} – ${formatDate(term.endDate)}`,
      })}
      toValues={(term) => ({ name: term.name, order: String(term.order), startDate: toDateInput(term.startDate), endDate: toDateInput(term.endDate) })}
      onCreate={(v) =>
        createTermAction({ academicYearId: v.academicYearId, name: text(v.name), order: num(v.order), startDate: v.startDate, endDate: v.endDate })
      }
      onUpdate={(id, v) =>
        updateTermAction({ termId: id, data: { name: text(v.name), order: num(v.order), startDate: v.startDate, endDate: v.endDate } })
      }
      onDelete={(id) => deleteTermAction({ termId: id })}
    />
  )
}
