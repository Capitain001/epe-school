import { useMemo, useState } from 'react'
import {
  Badge,
  Banner,
  buttonClass,
  EmptyState,
  Icon,
  linkButtonClass,
  SearchInput,
  selectClass,
  LoadingList,
  OfflineNotice,
} from '@epe/ui'
import type { createApi } from '../lib/api'
import { formatIsoDate } from '../lib/academicCalendar'
import { filterStudents, formatStudentName, STUDENT_STATUS_LABEL, type ClassFilter, type StatusFilter, type StudentRow, type StudentStatus } from '../lib/studentsView'
import { dataOf, useApiData } from '../lib/useApiData'
import { Link } from '@tanstack/react-router'
import { PATHS } from '../lib/views'
import { StudentDrawer, type ClassroomChoice } from './students/StudentDrawer'
import { StudentAvatar } from './students/StudentAvatar'
import { ApplicantsTab } from './students/ApplicantsTab'
import { StudentExitsTab } from './students/StudentExitsTab'
import { ImportTab } from './students/ImportTab'
import { FinanceTab } from './finance/FinanceTab'
import { DisciplineTab } from './students/DisciplineTab'
import { AnnouncementsTab } from './students/AnnouncementsTab'

type Api = ReturnType<typeof createApi>
type StudentsTab = 'dossiers' | 'candidatures' | 'sorties' | 'import' | 'finance' | 'discipline' | 'annonces'

const TABS: { id: StudentsTab; label: string }[] = [
  { id: 'dossiers', label: 'Dossiers' },
  { id: 'candidatures', label: 'Candidatures' },
  { id: 'sorties', label: 'Sorties' },
  { id: 'import', label: 'Import' },
  { id: 'finance', label: 'Scolarité & Finance' },
  { id: 'discipline', label: 'Discipline' },
  { id: 'annonces', label: 'Annonces' },
]

/** Dossiers des élèves : recherche, filtres par classe et statut, admission, fiche en panneau latéral. */
export function StudentsScreen({ api }: { api: Api }) {
  const years = useApiData(() => api.getAcademicYearsAction(), [api])
  const currentYear = dataOf(years.result)?.find((year) => year.isCurrent) ?? null
  const students = useApiData(() => api.getStudentsAction(), [api])
  const classrooms = useApiData(() => api.getClassroomsAction(currentYear?.id), [api, currentYear?.id])

  const [tab, setTab] = useState<StudentsTab>('dossiers')
  const [query, setQuery] = useState('')
  const [classroom, setClassroom] = useState<ClassFilter>('ALL')
  const [status, setStatus] = useState<StatusFilter>('ACTIVE')
  const [open, setOpen] = useState<{ id: string | null } | null>(null)

  const all = dataOf(students.result)
  const choices: ClassroomChoice[] = useMemo(
    () => (dataOf(classrooms.result) ?? []).map((c) => ({ id: c.id, name: c.name, enrolled: c._count.enrollments, maxStudents: c.maxStudents })),
    [classrooms.result],
  )
  const rows = useMemo(() => (all ?? []).map<StudentRow>((s) => ({ id: s.id, matricule: s.matricule, firstName: s.firstName, lastName: s.lastName, status: s.status as StudentStatus, classroomId: s.enrollments[0]?.classroom.id ?? null })), [all])
  const visibleIds = useMemo(() => new Set(filterStudents(rows, { query, classroom, status }).map((r) => r.id)), [rows, query, classroom, status])
  const visible = (all ?? []).filter((s) => visibleIds.has(s.id))
  const withoutClass = rows.filter((r) => r.status === 'ACTIVE' && !r.classroomId).length
  const selected = open?.id ? (all ?? []).find((s) => s.id === open.id) ?? null : null

  function reload() {
    students.reload()
    classrooms.reload()
  }

  if (students.offline || years.offline) return <OfflineNotice onRetry={() => { students.reload(); years.reload(); classrooms.reload() }} />
  if (!all) return <LoadingList rows={6} />

  return (
    <div className="space-y-5">
      {years.result && !currentYear && (
        <Banner tone="warning" action={<Link to={PATHS.year} className={linkButtonClass}>Définir l’année</Link>}>
          Aucune année scolaire en cours : les élèves peuvent être admis mais pas affectés à une classe.
        </Banner>
      )}

      <div className="flex items-center gap-1 border-b border-[var(--border)]" role="tablist" aria-label="Sections élèves">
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

      {tab === 'candidatures' && (
        <ApplicantsTab api={api} academicYearId={currentYear?.id ?? null} classrooms={choices} onAdmitted={reload} />
      )}
      {tab === 'discipline' && <DisciplineTab api={api} />}
      {tab === 'annonces' && <AnnouncementsTab api={api} classrooms={choices} />}
      {tab === 'sorties' && <StudentExitsTab api={api} />}
      {tab === 'import' && (
        <ImportTab
          api={api}
          onApplied={reload}
          onOpenUnassigned={() => {
            setClassroom('NONE')
            setStatus('ACTIVE')
            setTab('dossiers')
          }}
        />
      )}
      {tab === 'finance' && <FinanceTab api={api} academicYearId={currentYear?.id ?? null} classrooms={choices} />}

      {tab === 'dossiers' && (
        <>

      <div className="flex flex-wrap items-center gap-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Nom, prénom ou matricule" />
        <select className={`${selectClass} !h-8 !w-44`} value={classroom} onChange={(e) => setClassroom(e.target.value)} aria-label="Classe">
          <option value="ALL">Toutes les classes</option>
          <option value="NONE">Sans classe</option>
          {choices.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className={`${selectClass} !h-8 !w-36`} value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)} aria-label="Statut">
          <option value="ACTIVE">Élèves actifs</option>
          <option value="ALL">Tous les dossiers</option>
        </select>
        <div className="flex-1" />
        <button className={buttonClass} onClick={() => setOpen({ id: null })}>
          <Icon name="plus" />
          Nouvel élève
        </button>
      </div>

      {all.length === 0 ? (
        <EmptyState icon="graduation" title="Aucun élève" hint="Admettez le premier élève : son dossier reçoit un matricule automatiquement." action={<button className={buttonClass} onClick={() => setOpen({ id: null })}>Nouvel élève</button>} />
      ) : (
        <>
          <p className="flex flex-wrap items-center gap-x-3 text-sm text-[var(--muted)]">
            <span>{visible.length === rows.length ? `${rows.length} dossier${rows.length > 1 ? 's' : ''}` : `${visible.length} sur ${rows.length}`}</span>
            {withoutClass > 0 && classroom !== 'NONE' && (
              <button className={linkButtonClass} onClick={() => setClassroom('NONE')}>{withoutClass} sans classe</button>
            )}
          </p>
          {visible.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--muted)]">Aucun élève ne correspond à ces filtres.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left">
                  <th className="py-2 font-normal">Élève</th>
                  <th className="font-normal">Classe</th>
                  <th className="font-normal">Naissance</th>
                  <th className="font-normal">Statut</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((s) => {
                  const current = s.enrollments[0]
                  return (
                    <tr key={s.id} className="cursor-pointer border-t border-[var(--border)]" onClick={() => setOpen({ id: s.id })}>
                      <td className="py-2">
                        <button className="flex items-center gap-3 text-left" onClick={(e) => { e.stopPropagation(); setOpen({ id: s.id }) }}>
                          <StudentAvatar name={`${s.firstName} ${s.lastName}`} path={s.avatarUrl} />
                          <span>
                            <span className="block font-medium">{formatStudentName(s)}</span>
                            <span className="block text-xs text-[var(--muted)]">{s.matricule}</span>
                          </span>
                        </button>
                      </td>
                      <td>{current ? current.classroom.name : <span className="text-[var(--muted)]">Sans classe</span>}</td>
                      <td className="tabular-nums text-[var(--muted)]">{s.dateOfBirth ? formatIsoDate(s.dateOfBirth) : '—'}</td>
                      <td>{s.status === 'ACTIVE' ? <Badge tone="success">Actif</Badge> : <Badge tone="warning">{STUDENT_STATUS_LABEL[s.status as StudentStatus]}</Badge>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </>
      )}

      {open && (open.id === null || selected) && (
        <StudentDrawer key={open.id ?? 'new'} api={api} student={selected} classrooms={choices} hasYear={!!currentYear} onClose={() => setOpen(null)} onChanged={reload} />
      )}
        </>
      )}
    </div>
  )
}
