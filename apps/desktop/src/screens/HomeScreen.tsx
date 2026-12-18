import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Badge, buttonClass, Icon, linkButtonClass, Skeleton, type IconName, LoadingList, OfflineNotice } from '@epe/ui'
import type { createApi } from '../lib/api'
import { buildSetupSteps, countSetupGaps, findNextStep, type SetupCounts } from '../lib/schoolSetup'
import { dataOf, useApiData } from '../lib/useApiData'
import { PATHS, type ViewId } from '../lib/views'

type Api = ReturnType<typeof createApi>
const rowsOf = (result: unknown) => dataOf(result as { data?: never[] } | null) ?? []

/** Charge les effectifs de la structure de l'école (lectures seulement). */
async function loadCounts(api: Api): Promise<SetupCounts> {
  const [years, levels, classes, subjects, teachers, slots] = await Promise.all([
    api.getAcademicYearsAction(), api.getGradeLevelsAction(), api.getClassroomsAction(),
    api.getSubjectsAction(), api.getTeachersAction(), api.getTimetableSlotsAction(),
  ])
  const current = rowsOf(years).find((y: { isCurrent: boolean }) => y.isCurrent)
  const currentYear = current as { id: string } | undefined
  const terms = currentYear ? rowsOf(await api.getTermsAction(currentYear.id)) : []
  const classRows = (rowsOf(classes) as { id: string; academicYearId: string }[]).filter((c) => !currentYear || c.academicYearId === currentYear.id)
  const bySlots = new Set((rowsOf(slots) as { classroomId: string }[]).map((s) => s.classroomId))

  let withoutSubject = 0
  let withoutTeacher = 0
  for (const classroom of classRows) {
    const list = rowsOf(await api.getClassSubjectsAction(classroom.id)) as { teacherId: string | null }[]
    if (list.length === 0) withoutSubject++
    else if (!list.some((row) => row.teacherId)) withoutTeacher++
  }
  return {
    hasCurrentYear: !!currentYear,
    termCount: terms.length,
    gradeLevelCount: rowsOf(levels).length,
    classroomCount: classRows.length,
    subjectCount: rowsOf(subjects).length,
    teacherCount: rowsOf(teachers).length,
    classroomsWithoutSubjectCount: withoutSubject,
    classroomsWithoutTeacherCount: withoutTeacher,
    classroomsWithoutTimetableCount: classRows.filter((c) => !bySlots.has(c.id)).length,
  }
}

/** Les chiffres clés de l'école, chacun mène à son écran. */
const FIGURES: { key: keyof SetupCounts; label: string; icon: IconName; view: ViewId }[] = [
  { key: 'classroomCount', label: 'Classes', icon: 'classes', view: 'classrooms' },
  { key: 'teacherCount', label: 'Enseignants', icon: 'users', view: 'teachers' },
  { key: 'subjectCount', label: 'Matières', icon: 'book', view: 'subjects' },
  { key: 'termCount', label: 'Périodes', icon: 'calendar', view: 'year' },
]

/** Accueil : avancement de la mise en place de l'école, chiffres clés, prochaine étape. */
export function HomeScreen({ api }: { api: Api }) {
  const state = useApiData(() => loadCounts(api), [api])
  const [stepsExpanded, setStepsExpanded] = useState(false)
  if (state.offline) return <OfflineNotice onRetry={state.reload} />
  if (!state.result) {
    return state.loading ? (
      <div className="space-y-8">
        <Skeleton className="h-16 w-full" />
        <div className="grid grid-cols-4 gap-6"><Skeleton className="h-14" /><Skeleton className="h-14" /><Skeleton className="h-14" /><Skeleton className="h-14" /></div>
        <LoadingList rows={5} />
      </div>
    ) : (
      <OfflineNotice onRetry={state.reload} />
    )
  }

  const counts = state.result
  const steps = buildSetupSteps(counts)
  const next = findNextStep(steps)
  const gaps = countSetupGaps(steps)
  const doneCount = steps.length - gaps
  const percent = Math.round((doneCount / steps.length) * 100)

  return (
    <div className="space-y-9">
      <section className="space-y-3">
        <div className="flex items-end justify-between gap-6">
          <div className="space-y-1">
            <p className="text-lg font-semibold">
              {gaps === 0 ? 'L’école est prête.' : 'Mise en place de l’école'}
            </p>
            <p className="text-sm text-[var(--muted)]">
              {gaps === 0
                ? 'Année, classes, matières, enseignants et emploi du temps sont en place.'
                : `${doneCount} étape${doneCount > 1 ? 's' : ''} sur ${steps.length} terminée${doneCount > 1 ? 's' : ''}.`}
            </p>
          </div>
          {next && (
            <Link to={PATHS[next.view]} className={buttonClass}>
              {next.label}
              <Icon name="arrowRight" />
            </Link>
          )}
        </div>
        <div
          className="h-1.5 w-full overflow-hidden rounded-xs bg-[var(--surface-hover)]"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Avancement de la mise en place"
        >
          <div
            className={`h-full transition-[width] duration-500 ${gaps === 0 ? 'bg-[var(--success)]' : 'bg-[var(--accent)]'}`}
            style={{ width: `${percent}%` }}
          />
        </div>
      </section>

      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-xs border border-[var(--border)] bg-[var(--border)] sm:grid-cols-4">
        {FIGURES.map((figure) => (
          <Link
            key={figure.key}
            to={PATHS[figure.view]}
            className="group flex flex-col gap-2 bg-[var(--background)] px-4 py-4 text-left transition hover:bg-[var(--surface)]"
          >
            <span className="flex items-center justify-between text-[var(--muted)]">
              <span className="text-xs">{figure.label}</span>
              <Icon name={figure.icon} size={15} />
            </span>
            <span className="text-2xl font-semibold tabular-nums leading-none">{Number(counts[figure.key])}</span>
          </Link>
        ))}
      </section>

      {gaps > 0 && (
        <section className="space-y-1">
          <div className="flex items-center justify-between gap-4 pb-2">
            <h2 className="text-sm font-semibold">Étapes</h2>
            <button
              type="button"
              aria-expanded={stepsExpanded}
              onClick={() => setStepsExpanded((open) => !open)}
              className={`inline-flex items-center gap-1 ${linkButtonClass}`}
            >
              {stepsExpanded ? 'Réduire' : `Toutes les étapes (${doneCount}/${steps.length})`}
              <Icon name={stepsExpanded ? 'chevronDown' : 'chevronRight'} size={14} />
            </button>
          </div>
          <ol>
            {steps
              .map((step, index) => ({ step, index }))
              .filter(({ step }) => stepsExpanded || (next ? step.id === next.id : !step.done))
              .slice(0, stepsExpanded ? undefined : 1)
              .map(({ step, index }) => {
                const current = next?.id === step.id
                return (
                  <li
                    key={step.id}
                    className={`flex items-center gap-4 border-t border-[var(--border)] py-3 ${current ? 'bg-[var(--accent-soft)]/50 -mx-3 px-3' : ''}`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-xs text-xs font-medium ${
                        step.done
                          ? 'bg-[var(--success-soft)] text-[var(--success)]'
                          : current
                            ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                            : 'bg-[var(--surface-hover)] text-[var(--muted)]'
                      }`}
                    >
                      {step.done ? <Icon name="check" size={14} /> : index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm ${step.done ? 'text-[var(--muted)]' : 'font-medium'}`}>{step.label}</span>
                      <span className="block text-xs text-[var(--muted)]">{step.blockedBy ?? step.detail}</span>
                    </span>
                    {current && <Badge tone="accent">Prochaine</Badge>}
                    {!step.blockedBy && (
                      <Link
                        to={PATHS[step.view]}
                        className={`inline-flex h-7 items-center gap-1 rounded-xs px-2 text-xs transition ${
                          step.done ? 'text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]' : 'font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]'
                        }`}
                      >
                        {step.done ? 'Modifier' : 'Faire'}
                        <Icon name="chevronRight" size={13} />
                      </Link>
                    )}
                  </li>
                )
              })}
          </ol>
        </section>
      )}
    </div>
  )
}
