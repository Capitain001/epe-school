import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Badge, EmptyState, Icon, SearchInput, linkButtonClass, LoadingList, OfflineNotice } from '@epe/ui'
import { matchesQuery } from '@epe/client/search'
import type { createApi } from '../lib/api'
import { describeTeacher } from '../lib/schoolStructure'
import { dataOf, useApiData } from '../lib/useApiData'
import { PATHS } from '../lib/views'
import { ClassroomDetail } from './classrooms/ClassroomDetail'
import { ClassroomForm } from './classrooms/ClassroomForm'
import { GradeLevelsPanel } from './classrooms/GradeLevelsPanel'
import { EvaluationsTab } from './evaluation/EvaluationsTab'
import { CouncilsTab } from './evaluation/CouncilsTab'
import { ReportCardsTab } from './evaluation/ReportCardsTab'
import { GradingScalesTab } from './evaluation/GradingScalesTab'
import { PromotionTab } from './evaluation/PromotionTab'

type Api = ReturnType<typeof createApi>
type ClassroomsTab = 'structure' | 'evaluations' | 'councils' | 'reports' | 'scales' | 'promotion'

const TABS: { id: ClassroomsTab; label: string }[] = [
  { id: 'structure', label: 'Classes' },
  { id: 'evaluations', label: 'Évaluations & notes' },
  { id: 'councils', label: 'Conseils de classe' },
  { id: 'reports', label: 'Bulletins' },
  { id: 'scales', label: 'Barèmes' },
  { id: 'promotion', label: 'Réinscription' },
]

/** Niveaux, classes de l'année en cours, et pour chaque classe ses matières et enseignants. */
export function ClassroomsScreen({
  api,
  openId,
  onOpen,
}: {
  api: Api
  /** Classe ouverte (paramètre d'URL `classroom`), ou rien pour la liste. */
  openId?: string
  onOpen: (classroomId: string | null) => void
}) {
  const years = useApiData(() => api.getAcademicYearsAction(), [api])
  const current = dataOf(years.result)?.find((year) => year.isCurrent) ?? null
  const levels = useApiData(() => api.getGradeLevelsAction(), [api])
  const classrooms = useApiData(() => api.getClassroomsAction(current?.id), [api, current?.id])
  const teachers = useApiData(() => api.getTeachersAction(), [api])
  const subjects = useApiData(() => api.getSubjectsAction(), [api])
  const [tab, setTab] = useState<ClassroomsTab>('structure')
  const [filter, setFilter] = useState('')

  const levelRows = dataOf(levels.result) ?? []
  const classRows = dataOf(classrooms.result) ?? []
  const teacherRows = dataOf(teachers.result) ?? []
  const subjectRows = dataOf(subjects.result) ?? []
  const open = classRows.find((c) => c.id === openId)

  if (years.offline || levels.offline) return <OfflineNotice onRetry={() => { years.reload(); levels.reload(); classrooms.reload() }} />
  if (!years.result && years.loading) return <LoadingList rows={5} />

  if (open) {
    return (
      <ClassroomDetail
        api={api} classroom={open} classrooms={classRows} teachers={teacherRows} subjects={subjectRows}
        onBack={() => onOpen(null)} onChanged={classrooms.reload}
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border)]" role="tablist" aria-label="Sections classes et évaluations">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className="-mb-px border-b-2 px-3 py-2 text-sm transition aria-selected:border-[var(--accent)] aria-selected:font-medium aria-selected:text-[var(--foreground)] border-transparent text-[var(--muted)] hover:text-[var(--foreground)]"
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'evaluations' && (
        <EvaluationsTab api={api} academicYearId={current?.id ?? null} classrooms={classRows} subjects={subjectRows} />
      )}
      {tab === 'councils' && (
        <CouncilsTab api={api} academicYearId={current?.id ?? null} classrooms={classRows} />
      )}
      {tab === 'reports' && (
        <ReportCardsTab api={api} academicYearId={current?.id ?? null} classrooms={classRows} />
      )}
      {tab === 'scales' && <GradingScalesTab api={api} />}
      {tab === 'promotion' && <PromotionTab api={api} />}

      {tab === 'structure' && (
        <div className="space-y-10">
      <GradeLevelsPanel api={api} levels={levelRows} onChanged={levels.reload} />

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            Classes{current ? ` · ${current.name}` : ''} {classRows.length > 0 && <Badge>{classRows.length}</Badge>}
          </h2>
          {classRows.length > 8 && <SearchInput value={filter} onChange={setFilter} placeholder="Rechercher une classe" />}
        </div>
        {!current ? (
          <p className="text-sm text-[var(--muted)]">
            Il faut d’abord une année scolaire en cours.{' '}
            <Link to={PATHS.year} className={linkButtonClass}>Créer l’année</Link>
          </p>
        ) : levelRows.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">Ajoutez d’abord les niveaux ci-dessus.</p>
        ) : (
          <ClassroomForm api={api} academicYearId={current.id} levels={levelRows} classrooms={classRows} onChanged={classrooms.reload} />
        )}

        {current && classRows.length === 0 && levelRows.length > 0 && (
          <EmptyState icon="classes" title="Aucune classe pour cette année" hint="Choisissez un niveau ci-dessus : plusieurs classes peuvent être créées d’un coup (6e A, 6e B…)." />
        )}
        {classRows.length > 0 && (
          <table className="w-full text-sm">
            <thead className="text-left text-[var(--muted)]">
              <tr><th className="py-2 font-normal">Classe</th><th className="font-normal">Niveau</th><th className="font-normal">Prof. principal</th><th className="text-right font-normal">Effectif</th><th /></tr>
            </thead>
            <tbody>
              {classRows.filter((c) => matchesQuery(filter, c.name, c.gradeLevel.name)).map((c) => {
                const main = teacherRows.find((t) => t.id === c.mainTeacherId)
                return (
                  <tr key={c.id} className="border-t border-[var(--border)]">
                    <td className="py-2 font-medium">{c.name}</td>
                    <td>{c.gradeLevel.name}</td>
                    <td className="text-[var(--muted)]">{main ? describeTeacher(main) : '—'}</td>
                    <td className="text-right tabular-nums">
                      {c._count.enrollments}{c.maxStudents ? <span className="text-[var(--muted)]"> / {c.maxStudents}</span> : ''}
                      {c.maxStudents ? (
                        <span className="ml-auto mt-1 block h-1 w-16 overflow-hidden rounded-xs bg-[var(--surface-hover)]" aria-hidden="true">
                          <span
                            className={`block h-full ${c._count.enrollments >= c.maxStudents ? 'bg-[var(--danger)]' : 'bg-[var(--accent)]'}`}
                            style={{ width: `${Math.min(100, (c._count.enrollments / c.maxStudents) * 100)}%` }}
                          />
                        </span>
                      ) : null}
                    </td>
                    <td className="text-right">
                      <button className={`${linkButtonClass} inline-flex items-center gap-1`} onClick={() => onOpen(c.id)}>
                        Matières et enseignants <Icon name="chevronRight" size={13} />
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </section>
        </div>
      )}
    </div>
  )
}
