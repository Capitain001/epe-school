import { useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { Badge, Banner, EmptyState, Icon, SearchInput, SectionTitle, buttonClass, linkButtonClass, secondaryButtonClass } from '@epe/ui'
import type { createApi } from '../../lib/api'
import { resolveStructureLayout, shouldShowClassroomSearch } from '../../lib/classroomsLayout'
import { dataOf, useApiData, type DataOf } from '../../lib/useApiData'
import { PATHS } from '../../lib/views'
import { ClassroomForm } from './ClassroomForm'
import { ClassroomsTable } from './ClassroomsTable'
import { GradeLevelsPanel } from './GradeLevelsPanel'
import { SeriesPanel } from './SeriesPanel'

type Api = ReturnType<typeof createApi>
type AcademicYear = DataOf<Api['getAcademicYearsAction']>[number]
type GradeLevel = DataOf<Api['getGradeLevelsAction']>[number]
type Classroom = DataOf<Api['getClassroomsAction']>[number]
type Teacher = DataOf<Api['getTeachersAction']>[number]

type Props = {
  api: Api
  /** Année scolaire en cours, ou null s'il n'y en a pas. */
  academicYear: AcademicYear | null
  levels: GradeLevel[]
  classrooms: Classroom[]
  teachers: Teacher[]
  onLevelsChanged: () => void
  onClassroomsChanged: () => void
  onOpenClassroom: (classroomId: string) => void
}

/**
 * Onglet « Classes » : les classes de l'année (contenu principal) puis les niveaux.
 * Tant qu'il n'y a aucun niveau, ceux-ci passent en premier ; les formulaires ne sont dépliés que lorsqu'ils sont la prochaine étape.
 */
export function ClassroomsStructureTab({ api, academicYear, levels, classrooms, teachers, onLevelsChanged, onClassroomsChanged, onOpenClassroom }: Props) {
  const series = useApiData(() => api.getSeriesListAction(), [api])
  const seriesRows = dataOf(series.result) ?? []
  const layout = resolveStructureLayout({ hasCurrentYear: academicYear !== null, levelCount: levels.length, classroomCount: classrooms.length })
  // null = suivre la disposition proposée ; true/false = choix de la personne.
  const [levelsChoice, setLevelsChoice] = useState<boolean | null>(null)
  const [classFormChoice, setClassFormChoice] = useState<boolean | null>(null)
  const [filter, setFilter] = useState('')
  const levelsExpanded = levelsChoice ?? layout.levelsExpanded
  const classFormExpanded = classFormChoice ?? layout.classFormExpanded
  const canCreateClassrooms = layout.blocker === null

  const toggleLevels = () => setLevelsChoice(!levelsExpanded)
  const toggleClassForm = () => setClassFormChoice(!classFormExpanded)
  const closeClassForm = () => setClassFormChoice(false)

  const sections: Record<'levels' | 'classes', ReactNode> = {
    levels: <GradeLevelsPanel key="levels" api={api} levels={levels} expanded={levelsExpanded} onToggleExpanded={toggleLevels} onChanged={onLevelsChanged} />,
    classes: (
      <section key="classes" className="space-y-4">
        <SectionTitle
          actions={(
            <div className="flex items-center gap-3">
              {shouldShowClassroomSearch(classrooms.length) && <SearchInput value={filter} onChange={setFilter} placeholder="Rechercher une classe" />}
              {canCreateClassrooms && (
                <button type="button" className={`${classFormExpanded ? secondaryButtonClass : buttonClass}`} aria-expanded={classFormExpanded} onClick={toggleClassForm}>
                  <Icon name={classFormExpanded ? 'x' : 'plus'} size={14} />
                  {classFormExpanded ? 'Fermer' : 'Ajouter des classes'}
                </button>
              )}
            </div>
          )}
        >
          <span className="flex items-center gap-2">
            Classes{academicYear ? ` · ${academicYear.name}` : ''} {classrooms.length > 0 && <Badge>{classrooms.length}</Badge>}
          </span>
        </SectionTitle>

        {layout.blocker === 'year' && (
          <Banner tone="warning" action={<Link to={PATHS.year} className={linkButtonClass}>Créer l’année</Link>}>
            Il faut d’abord une année scolaire en cours.
          </Banner>
        )}
        {layout.blocker === 'levels' && <Banner>Ajoutez d’abord les niveaux ci-dessus : les classes s’appuient dessus.</Banner>}

        {canCreateClassrooms && academicYear && classFormExpanded && (
          <div className="border-l-2 border-[var(--accent)] pl-4">
            <ClassroomForm api={api} academicYearId={academicYear.id} levels={levels} series={seriesRows} classrooms={classrooms} onChanged={onClassroomsChanged} onCreated={closeClassForm} />
          </div>
        )}

        {canCreateClassrooms && classrooms.length === 0 && !classFormExpanded && (
          <EmptyState
            icon="classes"
            title="Aucune classe pour cette année"
            hint="Plusieurs classes peuvent être créées d’un coup (6e A, 6e B…)."
            action={<button type="button" className={buttonClass} onClick={toggleClassForm}>Ajouter des classes</button>}
          />
        )}

        {classrooms.length > 0 && <ClassroomsTable classrooms={classrooms} teachers={teachers} filter={filter} onOpenClassroom={onOpenClassroom} />}
      </section>
    ),
  }

  const [first, second] = layout.sectionOrder
  return (
    <div className="space-y-8">
      {sections[first]}
      <div className="border-t border-[var(--border)] pt-8">{sections[second]}</div>
      {levels.length > 0 && (
        <div className="border-t border-[var(--border)] pt-8">
          <SeriesPanel api={api} series={seriesRows} onChanged={series.reload} />
        </div>
      )}
    </div>
  )
}
