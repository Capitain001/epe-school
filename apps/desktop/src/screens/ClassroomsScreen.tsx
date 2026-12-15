import { useState } from 'react'
import { linkButtonClass } from '@epe/client/ui'
import type { createApi } from '../lib/api'
import { describeTeacher } from '../lib/schoolStructure'
import { dataOf, useApiData } from '../lib/useApiData'
import type { ViewId } from '../Shell'
import { ClassroomDetail } from './classrooms/ClassroomDetail'
import { ClassroomForm } from './classrooms/ClassroomForm'
import { GradeLevelsPanel } from './classrooms/GradeLevelsPanel'

type Api = ReturnType<typeof createApi>

/** Niveaux, classes de l'année en cours, et pour chaque classe ses matières et enseignants. */
export function ClassroomsScreen({ api, onNavigate }: { api: Api; onNavigate: (view: ViewId) => void }) {
  const years = useApiData(() => api.getAcademicYearsAction(), [api])
  const current = dataOf(years.result)?.find((year) => year.isCurrent) ?? null
  const levels = useApiData(() => api.getGradeLevelsAction(), [api])
  const classrooms = useApiData(() => api.getClassroomsAction(current?.id), [api, current?.id])
  const teachers = useApiData(() => api.getTeachersAction(), [api])
  const subjects = useApiData(() => api.getSubjectsAction(), [api])
  const [openId, setOpenId] = useState<string | null>(null)

  const levelRows = dataOf(levels.result) ?? []
  const classRows = dataOf(classrooms.result) ?? []
  const teacherRows = dataOf(teachers.result) ?? []
  const subjectRows = dataOf(subjects.result) ?? []
  const open = classRows.find((c) => c.id === openId)

  if (years.offline || levels.offline) return <p className="text-sm text-[var(--muted)]">Serveur injoignable.</p>

  if (open) {
    return (
      <ClassroomDetail
        api={api} classroom={open} classrooms={classRows} teachers={teacherRows} subjects={subjectRows}
        onBack={() => setOpenId(null)} onChanged={classrooms.reload}
      />
    )
  }

  return (
    <div className="space-y-10">
      <GradeLevelsPanel api={api} levels={levelRows} onChanged={levels.reload} />

      <section className="space-y-4">
        <h2 className="text-sm font-medium">Classes{current ? ` · ${current.name}` : ''}</h2>
        {!current ? (
          <p className="text-sm text-[var(--muted)]">
            Il faut d’abord une année scolaire en cours.{' '}
            <button className={linkButtonClass} onClick={() => onNavigate('year')}>Créer l’année</button>
          </p>
        ) : levelRows.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">Ajoutez d’abord les niveaux ci-dessus.</p>
        ) : (
          <ClassroomForm api={api} academicYearId={current.id} levels={levelRows} classrooms={classRows} onChanged={classrooms.reload} />
        )}

        {current && classRows.length === 0 && levelRows.length > 0 && <p className="text-sm text-[var(--muted)]">Aucune classe pour cette année.</p>}
        {classRows.length > 0 && (
          <table className="w-full text-sm">
            <thead className="text-left text-[var(--muted)]">
              <tr><th className="py-2 font-normal">Classe</th><th className="font-normal">Niveau</th><th className="font-normal">Prof. principal</th><th className="text-right font-normal">Effectif</th><th /></tr>
            </thead>
            <tbody>
              {classRows.map((c) => {
                const main = teacherRows.find((t) => t.id === c.mainTeacherId)
                return (
                  <tr key={c.id} className="border-t border-[var(--border)]">
                    <td className="py-2">{c.name}</td>
                    <td>{c.gradeLevel.name}</td>
                    <td className="text-[var(--muted)]">{main ? describeTeacher(main) : '—'}</td>
                    <td className="text-right">{c._count.enrollments}{c.maxStudents ? ` / ${c.maxStudents}` : ''}</td>
                    <td className="text-right"><button className={linkButtonClass} onClick={() => setOpenId(c.id)}>Matières et enseignants</button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
