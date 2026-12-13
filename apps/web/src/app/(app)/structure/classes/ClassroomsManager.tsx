'use client'

import Link from 'next/link'
import EntityManager from '@/components/structure/EntityManager'
import { optNum, text } from '@/components/structure/values'
import { createClassroomAction, removeClassroomAction, updateClassroomAction, type GetClassroomsDto } from '@/services/classroom'
import type { GetAcademicYearsDto } from '@/services/academic-year'
import type { GetGradeLevelsDto } from '@/services/grade-level'
import type { GetSeriesListDto } from '@/services/series'

export default function ClassroomsManager({
  classrooms,
  years,
  levels,
  series,
}: {
  classrooms: GetClassroomsDto
  years: GetAcademicYearsDto
  levels: GetGradeLevelsDto
  series: GetSeriesListDto
}) {
  const yearName = new Map(years.map((year) => [year.id, year.name]))

  return (
    <EntityManager
      title="Classes"
      singular="une classe"
      emptyText="Aucune classe n’a encore été créée."
      items={classrooms}
      columns={[
        { header: 'Classe', cell: (c) => c.name },
        { header: 'Niveau', cell: (c) => c.gradeLevel.name, className: 'text-muted-foreground' },
        { header: 'Série', cell: (c) => c.series?.name ?? '—', className: 'text-muted-foreground' },
        { header: 'Année', cell: (c) => yearName.get(c.academicYearId) ?? '—', className: 'text-muted-foreground' },
        { header: 'Effectif', cell: (c) => `${c._count.enrollments}${c.maxStudents ? ` / ${c.maxStudents}` : ''}`, className: 'text-muted-foreground tabular-nums' },
      ]}
      fields={[
        { name: 'academicYearId', label: 'Année scolaire', type: 'select', required: true, createOnly: true, options: years.map((y) => ({ value: y.id, label: y.name })) },
        { name: 'gradeLevelId', label: 'Niveau', type: 'select', required: true, options: levels.map((l) => ({ value: l.id, label: `${l.name} (${l.cycle.name})` })) },
        { name: 'seriesId', label: 'Série', type: 'select', emptyLabel: 'Aucune série', options: series.map((s) => ({ value: s.id, label: s.name })) },
        { name: 'name', label: 'Nom (ex. 6e A)', required: true, maxLength: 50 },
        { name: 'maxStudents', label: 'Effectif maximum', type: 'number', min: 1, step: 1 },
      ]}
      describe={(classroom) => ({
        title: classroom.name,
        subtitle: [
          classroom.gradeLevel.name,
          classroom.series ? `série ${classroom.series.name}` : null,
          yearName.get(classroom.academicYearId),
          `${classroom._count.enrollments} élève${classroom._count.enrollments > 1 ? 's' : ''}${classroom.maxStudents ? ` / ${classroom.maxStudents}` : ''}`,
        ]
          .filter(Boolean)
          .join(' · '),
      })}
      toValues={(classroom) => ({
        gradeLevelId: classroom.gradeLevelId,
        seriesId: classroom.seriesId ?? '',
        name: classroom.name,
        maxStudents: classroom.maxStudents ? String(classroom.maxStudents) : '',
      })}
      onCreate={(v) =>
        createClassroomAction({
          academicYearId: v.academicYearId,
          gradeLevelId: v.gradeLevelId,
          seriesId: v.seriesId || null,
          name: text(v.name),
          maxStudents: optNum(v.maxStudents),
        })
      }
      onUpdate={(id, v) =>
        updateClassroomAction({
          classroomId: id,
          data: { gradeLevelId: v.gradeLevelId, seriesId: v.seriesId || null, name: text(v.name), maxStudents: optNum(v.maxStudents) },
        })
      }
      onDelete={(id) => removeClassroomAction({ classroomId: id })}
      rowExtra={(classroom) => (
        <Link
          href={`/structure/classes/${classroom.id}`}
          className="mr-1 inline-flex h-8 items-center rounded-xs px-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          Matières
        </Link>
      )}
    />
  )
}
