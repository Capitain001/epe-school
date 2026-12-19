import { useState, type FormEvent } from 'react'
import { hasData } from '@epe/types'
import {
  Avatar,
  Badge,
  Banner,
  ConfirmDialog,
  EmptyState,
  Field,
  FormError,
  Icon,
  SearchInput,
  Spinner,
  buttonClass,
  inputClass,
  linkButtonClass,
  secondaryButtonClass,
  selectClass,
  toast,
  LoadingList,
  OfflineNotice,
  ReusableDialog,
} from '@epe/ui'
import { matchesQuery } from '@epe/client/search'
import type { createApi } from '../lib/api'
import { formatIsoDate } from '../lib/academicCalendar'
import { EMPLOYMENT_TYPE_LABEL, type EmploymentType } from '../lib/peopleLot2'
import { failureMessage, useApiData } from '../lib/useApiData'
import { TeacherDrawer } from './teachers/TeacherDrawer'
import { VacataireHoursTab } from './teachers/VacataireHoursTab'

type Api = ReturnType<typeof createApi>
type TeachersTab = 'list' | 'vacataires'

const emptyForm = { firstName: '', lastName: '', email: '', password: '', hireDate: '', employmentType: '' }
type PasswordMode = 'GENERATED' | 'FIXED'

export function TeachersScreen({ api }: { api: Api }) {
  const teachers = useApiData(() => api.getTeachersAction(), [api])
  const [dialogOpen, setDialogOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [passwordMode, setPasswordMode] = useState<PasswordMode>('GENERATED')
  const [created, setCreated] = useState<{ name: string; email: string; password: string | null } | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [filter, setFilter] = useState('')
  const [removing, setRemoving] = useState(false)
  const [openTeacherId, setOpenTeacherId] = useState<string | null>(null)
  const [tab, setTab] = useState<TeachersTab>('list')

  const set = (key: keyof typeof emptyForm) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [key]: event.target.value }))

  function openDialog() {
    setError(null)
    setForm(emptyForm)
    setPasswordMode('GENERATED')
    setDialogOpen(true)
  }

  function closeDialog() {
    if (busy) return
    setDialogOpen(false)
    setError(null)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setCreated(null)
    setCopied(false)
    try {
      const { password, hireDate, employmentType, ...person } = form
      const details = {
        hireDate: hireDate || null,
        employmentType: (employmentType || null) as EmploymentType | null,
      }
      const res = await api.createTeacherAction(
        passwordMode === 'FIXED'
          ? { ...person, ...details, passwordMode: 'FIXED', password }
          : { ...person, ...details, passwordMode: 'GENERATED' },
      )
      if (hasData(res)) {
        setCreated({
          name: `${res.data.firstName} ${res.data.lastName}`,
          email: res.data.email,
          password: res.data.temporaryPassword,
        })
        setForm(emptyForm)
        setDialogOpen(false)
        toast('Enseignant ajouté')
        teachers.reload()
      } else {
        setError(res.error)
      }
    } catch (e) {
      setError(failureMessage(e))
    } finally {
      setBusy(false)
    }
  }

  async function remove(teacherId: string) {
    setError(null)
    setRemoving(true)
    try {
      const res = await api.removeTeacherAction({ teacherId })
      if (hasData(res)) {
        toast('Enseignant retiré')
        teachers.reload()
      } else setError(res.error)
    } catch (e) {
      setError(failureMessage(e))
    } finally {
      setRemoving(false)
      setConfirmId(null)
    }
  }

  async function copyPassword(password: string) {
    try {
      await navigator.clipboard.writeText(password)
      setCopied(true)
      toast('Mot de passe copié')
    } catch {
      setCopied(false)
    }
  }

  const rows = teachers.result && hasData(teachers.result) ? teachers.result.data : null
  const openTeacher = openTeacherId ? (rows ?? []).find((t) => t.id === openTeacherId) ?? null : null

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-4 border-b border-[var(--border)]">
        <div className="flex items-center gap-1" role="tablist" aria-label="Sections enseignants">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'list'}
            onClick={() => setTab('list')}
            className="-mb-px border-b-2 px-3 py-2 text-sm transition aria-selected:border-[var(--accent)] aria-selected:font-medium aria-selected:text-[var(--foreground)] border-transparent text-[var(--muted)] hover:text-[var(--foreground)]"
          >
            Enseignants {rows && <Badge>{rows.length}</Badge>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'vacataires'}
            onClick={() => setTab('vacataires')}
            className="-mb-px border-b-2 px-3 py-2 text-sm transition aria-selected:border-[var(--accent)] aria-selected:font-medium aria-selected:text-[var(--foreground)] border-transparent text-[var(--muted)] hover:text-[var(--foreground)]"
          >
            Heures vacataires
          </button>
        </div>
        {tab === 'list' && (
          <button type="button" className={buttonClass} onClick={openDialog}>
            <Icon name="plus" />
            Ajouter l’enseignant
          </button>
        )}
      </div>

      {tab === 'vacataires' && <VacataireHoursTab api={api} />}
      {tab === 'list' && (
        <>

      {created && (
        <Banner
          tone="success"
          action={
            created.password ? (
              <button
                type="button"
                className={secondaryButtonClass}
                onClick={() => copyPassword(created.password!)}
              >
                <Icon name={copied ? 'check' : 'copy'} />
                {copied ? 'Copié' : 'Copier'}
              </button>
            ) : undefined
          }
        >
          <div className="space-y-1">
            {created.password ? (
              <>
                <p>
                  <span className="font-medium">{created.name}</span> ({created.email}) peut se connecter avec ce mot de passe provisoire :
                </p>
                <p className="select-all font-mono text-base tracking-wide">{created.password}</p>
                <p className="text-[var(--muted)]">Il ne sera plus affiché : transmettez-le maintenant.</p>
              </>
            ) : (
              <p>
                <span className="font-medium">{created.name}</span> ({created.email}) peut se connecter avec le mot de passe que vous avez défini.
              </p>
            )}
            <p className="text-[var(--muted)]">Il devra en choisir un nouveau à sa première connexion.</p>
          </div>
        </Banner>
      )}

      {!dialogOpen && <FormError message={error} />}
      {teachers.offline && <OfflineNotice onRetry={teachers.reload} />}
      {teachers.result && 'error' in teachers.result && <FormError message={teachers.result.error ?? null} />}
      {!rows && teachers.loading && <LoadingList rows={4} />}
      {rows && rows.length === 0 && (
        <EmptyState
          icon="users"
          title="Aucun enseignant"
          hint="Cliquez sur « Ajouter l’enseignant » pour créer le premier compte de connexion."
        />
      )}
      {rows && rows.length > 0 && (
        <section className="space-y-3">
          {rows.length > 5 && (
            <div className="flex justify-end">
              <SearchInput value={filter} onChange={setFilter} placeholder="Rechercher un enseignant" />
            </div>
          )}
          <table className="w-full text-sm">
            <thead className="text-left text-[var(--muted)]">
              <tr>
                <th className="py-2 font-normal">Nom</th>
                <th className="font-normal">Courriel</th>
                <th className="font-normal">Contrat</th>
                <th className="font-normal">Embauche</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows
                .filter((teacher) =>
                  matchesQuery(filter, teacher.user.firstName, teacher.user.lastName, teacher.user.email),
                )
                .map((teacher) => (
                  <tr
                    key={teacher.id}
                    className="cursor-pointer border-t border-[var(--border)]"
                    onClick={() => setOpenTeacherId(teacher.id)}
                  >
                    <td className="py-2">
                      <span className="flex items-center gap-3">
                        <Avatar name={`${teacher.user.firstName} ${teacher.user.lastName}`} />
                        <span className="font-medium">
                          {teacher.user.lastName} {teacher.user.firstName}
                        </span>
                      </span>
                    </td>
                    <td className="text-[var(--muted)]">{teacher.user.email ?? '—'}</td>
                    <td className="text-[var(--muted)]">
                      {teacher.employmentType ? EMPLOYMENT_TYPE_LABEL[teacher.employmentType as EmploymentType] : '—'}
                    </td>
                    <td className="tabular-nums text-[var(--muted)]">
                      {teacher.hireDate ? formatIsoDate(teacher.hireDate) : '—'}
                    </td>
                    <td className="text-right" onClick={(e) => e.stopPropagation()}>
                      <span className="inline-flex items-center gap-3">
                        <button className={linkButtonClass} onClick={() => setOpenTeacherId(teacher.id)}>
                          Fiche
                        </button>
                        <button className={linkButtonClass} onClick={() => setConfirmId(teacher.id)}>
                          Retirer
                        </button>
                      </span>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          {rows.every(
            (teacher) => !matchesQuery(filter, teacher.user.firstName, teacher.user.lastName, teacher.user.email),
          ) && (
            <p className="py-4 text-center text-sm text-[var(--muted)]">
              Aucun enseignant ne correspond à « {filter} ».
            </p>
          )}
        </section>
      )}

      <ReusableDialog
        open={dialogOpen}
        title="Ajouter un enseignant"
        onClose={closeDialog}
        closeDisabled={busy}
      >
        <form onSubmit={submit} className="mx-auto max-w-2xl space-y-6 pt-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Prénom">
              <input className={inputClass} value={form.firstName} onChange={set('firstName')} required />
            </Field>
            <Field label="Nom">
              <input className={inputClass} value={form.lastName} onChange={set('lastName')} required />
            </Field>
          </div>
          <Field label="Courriel">
            <input className={inputClass} type="email" value={form.email} onChange={set('email')} required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Type de contrat">
              <select className={selectClass} value={form.employmentType} onChange={set('employmentType')}>
                <option value="">Non renseigné</option>
                {Object.entries(EMPLOYMENT_TYPE_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </Field>
            <Field label="Date d’embauche">
              <input className={inputClass} type="date" value={form.hireDate} onChange={set('hireDate')} />
            </Field>
          </div>
          <fieldset className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="radio"
                checked={passwordMode === 'GENERATED'}
                onChange={() => setPasswordMode('GENERATED')}
              />
              Mot de passe généré
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                checked={passwordMode === 'FIXED'}
                onChange={() => setPasswordMode('FIXED')}
              />
              Mot de passe défini par l’école
            </label>
          </fieldset>
          {passwordMode === 'FIXED' && (
            <div className="max-w-xs">
              <Field label="Mot de passe (8 caractères minimum)">
                <input
                  className={inputClass}
                  type="text"
                  autoComplete="off"
                  minLength={8}
                  value={form.password}
                  onChange={set('password')}
                  required
                />
              </Field>
            </div>
          )}
          <FormError message={error} />
          <div className="flex items-center gap-3">
            <button className={buttonClass} disabled={busy}>
              {busy ? <Spinner size={14} /> : <Icon name="plus" />}
              Ajouter l’enseignant
            </button>
            <button
              type="button"
              className={secondaryButtonClass}
              onClick={closeDialog}
              disabled={busy}
            >
              Annuler
            </button>
          </div>
        </form>
      </ReusableDialog>

      {openTeacher && (
        <TeacherDrawer
          key={openTeacher.id}
          api={api}
          teacher={openTeacher}
          onClose={() => setOpenTeacherId(null)}
          onChanged={teachers.reload}
        />
      )}

      {confirmId && (
        <ConfirmDialog
          title="Retirer cet enseignant ?"
          message="Son accès à l’école est coupé. Impossible tant qu’il a des créneaux dans l’emploi du temps."
          confirmLabel="Retirer"
          busy={removing}
          onConfirm={() => remove(confirmId)}
          onCancel={() => setConfirmId(null)}
        />
      )}
        </>
      )}
    </div>
  )
}