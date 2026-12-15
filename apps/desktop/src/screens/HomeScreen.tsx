import { buttonClass, linkButtonClass } from '@epe/client/ui'
import type { createApi } from '../lib/api'
import { buildSetupSteps, countSetupGaps, findNextStep, type SetupCounts } from '../lib/schoolSetup'
import { dataOf, useApiData } from '../lib/useApiData'
import type { ViewId } from '../Shell'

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

/** Accueil : checklist de mise en place de l'école et prochaine étape. */
export function HomeScreen({ api, onNavigate }: { api: Api; onNavigate: (view: ViewId) => void }) {
  const state = useApiData(() => loadCounts(api), [api])
  if (state.offline) return <p className="text-sm text-[var(--muted)]">Serveur injoignable.</p>
  if (!state.result) return <p className="text-sm text-[var(--muted)]">{state.loading ? 'Chargement…' : 'Données indisponibles.'}</p>

  const steps = buildSetupSteps(state.result)
  const next = findNextStep(steps)
  const gaps = countSetupGaps(steps)

  return (
    <div className="space-y-6">
      <p className="text-sm">
        {gaps === 0 ? 'L’école est prête : année, classes, matières, enseignants et emploi du temps sont en place.' : `Mise en place de l’école : ${steps.length - gaps} étape${steps.length - gaps > 1 ? 's' : ''} sur ${steps.length}.`}
      </p>
      {next && (
        <button className={buttonClass} onClick={() => onNavigate(next.view)}>
          Continuer : {next.label}
        </button>
      )}
      <ol className="text-sm">
        {steps.map((step, index) => (
          <li key={step.id} className="flex items-baseline gap-3 border-t border-[var(--border)] py-2.5">
            <span className="w-5 text-[var(--muted)]">{step.done ? '✓' : index + 1}</span>
            <span className="flex-1">
              <span className={step.done ? 'text-[var(--muted)]' : 'font-medium'}>{step.label}</span>
              <span className="block text-xs text-[var(--muted)]">{step.blockedBy ?? step.detail}</span>
            </span>
            {!step.blockedBy && (
              <button className={linkButtonClass} onClick={() => onNavigate(step.view)}>{step.done ? 'Modifier' : 'Faire'}</button>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}
