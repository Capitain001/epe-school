import { useState } from 'react'
import { LoadingList, OfflineNotice } from '@epe/ui'
import type { createApi } from '../lib/api'
import { dataOf, useApiData } from '../lib/useApiData'
import { ClassroomDetail } from './classrooms/ClassroomDetail'
import { ClassroomsStructureTab } from './classrooms/ClassroomsStructureTab'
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
        <ClassroomsStructureTab
          api={api}
          academicYear={current}
          levels={levelRows}
          classrooms={classRows}
          teachers={teacherRows}
          onLevelsChanged={levels.reload}
          onClassroomsChanged={classrooms.reload}
          onOpenClassroom={onOpen}
        />
      )}
    </div>
  )
}
