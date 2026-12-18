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
  toast,
} from '@epe/client/ui'
import { LoadingList, OfflineNotice } from '../components/states'
import ReusableDialog from '../components/ReusableDialog'
import { matchesQuery } from '@epe/client/search'
import type { createApi } from '../lib/api'
import { failureMessage, useApiData } from '../lib/useApiData'

type Api = ReturnType<typeof createApi>

const emptyForm = { firstName: '', lastName: '', email: '', password: '' }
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
      const { password, ...person } = form
      const res = await api.createTeacherAction(
        passwordMode === 'FIXED'
          ? { ...person, passwordMode: 'FIXED', password }
          : { ...person, passwordMode: 'GENERATED' },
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

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          Enseignants {rows && <Badge>{rows.length}</Badge>}
        </h2>
        <button type="button" className={buttonClass} onClick={openDialog}>
          <Icon name="plus" />
          Ajouter l’enseignant
        </button>
      </div>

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
                <th />
              </tr>
            </thead>
            <tbody>
              {rows
                .filter((teacher) =>
                  matchesQuery(filter, teacher.user.firstName, teacher.user.lastName, teacher.user.email),
                )
                .map((teacher) => (
                  <tr key={teacher.id} className="border-t border-[var(--border)]">
                    <td className="py-2">
                      <span className="flex items-center gap-3">
                        <Avatar name={`${teacher.user.firstName} ${teacher.user.lastName}`} />
                        <span className="font-medium">
                          {teacher.user.lastName} {teacher.user.firstName}
                        </span>
                      </span>
                    </td>
                    <td className="text-[var(--muted)]">{teacher.user.email}</td>
                    <td className="text-right">
                      <button className={linkButtonClass} onClick={() => setConfirmId(teacher.id)}>
                        Retirer
                      </button>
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
    </div>
  )
}