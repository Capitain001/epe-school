import { useState, type FormEvent } from 'react'
import { hasData } from '@epe/types'
import { buttonClass, dangerLinkClass, Field, FormError, inputClass, linkButtonClass } from '@epe/client/ui'
import type { createApi } from '../lib/api'
import { failureMessage, useApiData } from '../lib/useApiData'

type Api = ReturnType<typeof createApi>

const emptyForm = { firstName: '', lastName: '', email: '' }

export function TeachersScreen({ api }: { api: Api }) {
  const teachers = useApiData(() => api.getTeachersAction(), [api])
  const [form, setForm] = useState(emptyForm)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<{ name: string; email: string; password: string } | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const set = (key: keyof typeof emptyForm) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [key]: event.target.value }))

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setCreated(null)
    setCopied(false)
    try {
      const res = await api.createTeacherAction(form)
      if (hasData(res)) {
        setCreated({
          name: `${res.data.firstName} ${res.data.lastName}`,
          email: res.data.email,
          password: res.data.temporaryPassword,
        })
        setForm(emptyForm)
        teachers.reload()
      } else setError(res.error)
    } catch (e) {
      setError(failureMessage(e))
    } finally {
      setBusy(false)
    }
  }

  async function remove(teacherId: string) {
    setError(null)
    try {
      const res = await api.removeTeacherAction({ teacherId })
      if (hasData(res)) teachers.reload()
      else setError(res.error)
    } catch (e) {
      setError(failureMessage(e))
    } finally {
      setConfirmId(null)
    }
  }

  async function copyPassword(password: string) {
    try {
      await navigator.clipboard.writeText(password)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  const rows = teachers.result && hasData(teachers.result) ? teachers.result.data : null

  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Prénom">
            <input className={inputClass} value={form.firstName} onChange={set('firstName')} required />
          </Field>
          <Field label="Nom">
            <input className={inputClass} value={form.lastName} onChange={set('lastName')} required />
          </Field>
          <Field label="Courriel">
            <input className={inputClass} type="email" value={form.email} onChange={set('email')} required />
          </Field>
        </div>
        <FormError message={error} />
        <button className={buttonClass} disabled={busy}>
          Ajouter l’enseignant
        </button>
      </form>

      {created && (
        <div className="space-y-1 border-l-2 border-[var(--foreground)] pl-4 text-sm">
          <p>
            {created.name} ({created.email}) peut se connecter avec ce mot de passe provisoire :
          </p>
          <p className="font-mono text-base">{created.password}</p>
          <p className="text-[var(--muted)]">Il ne sera plus affiché : transmettez-le maintenant.</p>
          <button type="button" className={linkButtonClass} onClick={() => copyPassword(created.password)}>
            {copied ? 'Copié' : 'Copier'}
          </button>
        </div>
      )}

      {teachers.offline && <p className="text-sm text-[var(--muted)]">Serveur injoignable.</p>}
      {teachers.result && 'error' in teachers.result && <FormError message={teachers.result.error ?? null} />}
      {rows && rows.length === 0 && <p className="text-sm text-[var(--muted)]">Aucun enseignant.</p>}
      {rows && rows.length > 0 && (
        <table className="w-full text-sm">
          <thead className="text-left text-[var(--muted)]">
            <tr>
              <th className="py-2 font-normal">Nom</th>
              <th className="font-normal">Courriel</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((teacher) => (
              <tr key={teacher.id} className="border-t border-[var(--border)]">
                <td className="py-2">
                  {teacher.user.lastName} {teacher.user.firstName}
                </td>
                <td>{teacher.user.email}</td>
                <td className="text-right">
                  {confirmId === teacher.id ? (
                    <span className="space-x-3">
                      <button className={dangerLinkClass} onClick={() => remove(teacher.id)}>
                        Confirmer
                      </button>
                      <button className={linkButtonClass} onClick={() => setConfirmId(null)}>
                        Annuler
                      </button>
                    </span>
                  ) : (
                    <button className={linkButtonClass} onClick={() => setConfirmId(teacher.id)}>
                      Retirer
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
