import { Icon, linkButtonClass } from '@epe/ui'
import { matchesQuery } from '@epe/client/search'
import type { createApi } from '../../lib/api'
import { describeClassroomCapacity } from '../../lib/classroomsLayout'
import { describeTeacher } from '../../lib/schoolStructure'
import type { DataOf } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>
type Classroom = DataOf<Api['getClassroomsAction']>[number]
type Teacher = DataOf<Api['getTeachersAction']>[number]

type Props = {
  classrooms: Classroom[]
  teachers: Teacher[]
  /** Texte de recherche (nom de classe ou de niveau). */
  filter: string
  onOpenClassroom: (classroomId: string) => void
}

/** Classes de l'année : niveau, professeur principal, effectif avec jauge, accès aux matières et enseignants. */
export function ClassroomsTable({ classrooms, teachers, filter, onOpenClassroom }: Props) {
  const rows = classrooms.filter((c) => matchesQuery(filter, c.name, c.gradeLevel.name))

  if (rows.length === 0) return <p className="text-sm text-[var(--muted)]">Aucune classe ne correspond à « {filter} ».</p>

  return (
    <table className="w-full text-sm">
      <thead className="text-left text-[var(--muted)]">
        <tr>
          <th className="py-2 font-normal">Classe</th>
          <th className="font-normal">Niveau</th>
          <th className="font-normal">Prof. principal</th>
          <th className="text-right font-normal">Effectif</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {rows.map((classroom) => {
          const mainTeacher = teachers.find((t) => t.id === classroom.mainTeacherId)
          const capacity = describeClassroomCapacity(classroom._count.enrollments, classroom.maxStudents)
          return (
            <tr key={classroom.id} className="border-t border-[var(--border)]">
              <td className="py-2 font-medium">{classroom.name}</td>
              <td>{classroom.gradeLevel.name}</td>
              <td className="text-[var(--muted)]">{mainTeacher ? describeTeacher(mainTeacher) : '—'}</td>
              <td className="text-right tabular-nums">
                {capacity.enrolled}
                {capacity.max && <span className="text-[var(--muted)]"> / {capacity.max}</span>}
                {capacity.barWidth && (
                  <span className="ml-auto mt-1 block h-1 w-16 overflow-hidden rounded-xs bg-[var(--surface-hover)]" aria-hidden="true">
                    <span className={`block h-full ${capacity.isFull ? 'bg-[var(--danger)]' : 'bg-[var(--accent)]'}`} style={{ width: capacity.barWidth }} />
                  </span>
                )}
              </td>
              <td className="text-right">
                <button className={`${linkButtonClass} inline-flex items-center gap-1`} onClick={() => onOpenClassroom(classroom.id)}>
                  Matières et enseignants <Icon name="chevronRight" size={13} />
                </button>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
