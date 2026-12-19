import { useState, type FormEvent } from 'react'
import { DocumentAttachmentsPanel } from '../documents/DocumentAttachmentsPanel'
import {
  Badge,
  buttonClass,
  EmptyState,
  Field,
  FormError,
  Icon,
  inputClass,
  LoadingList,
  OfflineNotice,
  ReusableDialog,
  secondaryButtonClass,
  selectClass,
  Spinner,
  toast,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { formatIsoDate } from '../../lib/academicCalendar'
import { dataOf, expectData, useActionRunner, useApiData } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>
type Audience = 'ALL_GUARDIANS' | 'ALL_STAFF' | 'CLASSROOM' | 'INDIVIDUAL'

const AUDIENCE_LABEL: Record<Audience, string> = {
  ALL_GUARDIANS: 'Tous les tuteurs',
  ALL_STAFF: 'Tout le personnel',
  CLASSROOM: 'Une classe',
  INDIVIDUAL: 'Destinataires choisis',
}

/** Composition, publication in-app et copie WhatsApp/SMS des annonces (Lot 4.3). */
export function AnnouncementsTab({
  api,
  classrooms,
}: {
  api: Api
  classrooms: { id: string; name: string }[]
}) {
  const announcements = useApiData(() => api.getAnnouncementsAction(), [api])
  const writer = useActionRunner()

  const [attaching, setAttaching] = useState<{ id: string; label: string } | null>(null)
  const [form, setForm] = useState({
    title: '',
    body: '',
    audience: 'ALL_GUARDIANS' as Audience,
    classroomId: '',
  })

  if (announcements.offline) return <OfflineNotice onRetry={announcements.reload} />
  const rows = dataOf(announcements.result)
  if (!rows) return <LoadingList rows={4} />

  async function submit(event: FormEvent) {
    event.preventDefault()
    const ok = await writer.run(async () => {
      expectData(
        await api.createAnnouncementAction({
          title: form.title,
          body: form.body,
          audience: form.audience,
          classroomId: form.audience === 'CLASSROOM' ? form.classroomId || null : null,
        }),
      )
    }, 'Annonce enregistrée (brouillon)')
    if (ok) {
      setForm({ title: '', body: '', audience: 'ALL_GUARDIANS', classroomId: '' })
      announcements.reload()
    }
  }

  async function publish(announcementId: string) {
    const ok = await writer.run(async () => {
      expectData(
        await api.publishAnnouncementAction({
          announcementId,
          channels: ['IN_APP'],
        }),
      )
    }, 'Annonce publiée (in-app)')
    if (ok) announcements.reload()
  }

  async function copyText(title: string, body: string) {
    try {
      await navigator.clipboard.writeText(`${title}\n\n${body}`)
      toast('Texte copié pour WhatsApp / SMS')
    } catch {
      toast('Impossible d’accéder au presse-papiers')
    }
  }

  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="space-y-4 border-b border-[var(--border)] pb-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Titre">
            <input
              className={inputClass}
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              required
            />
          </Field>
          <Field label="Audience">
            <select
              className={selectClass}
              value={form.audience}
              onChange={(e) => setForm((f) => ({ ...f, audience: e.target.value as Audience }))}
            >
              {Object.entries(AUDIENCE_LABEL).map(([k, l]) => (
                <option key={k} value={k}>{l}</option>
              ))}
            </select>
          </Field>
          {form.audience === 'CLASSROOM' && (
            <Field label="Classe ciblée">
              <select
                className={selectClass}
                value={form.classroomId}
                onChange={(e) => setForm((f) => ({ ...f, classroomId: e.target.value }))}
                required
              >
                <option value="">Choisir une classe…</option>
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
          )}
        </div>

        <Field label="Message (livraison in-app + copiable WhatsApp/SMS)">
          <textarea
            className={`${inputClass} min-h-24 py-2`}
            value={form.body}
            onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
            required
          />
        </Field>

        <FormError message={writer.error} />

        <button className={buttonClass} disabled={writer.busy || !form.title.trim() || !form.body.trim()}>
          {writer.busy ? <Spinner size={14} /> : <Icon name="plus" />}
          Créer le brouillon
        </button>
      </form>

      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
          Annonces ({rows.length})
        </h3>
        {rows.length === 0 ? (
          <EmptyState title="Aucune annonce" />
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                <th className="py-2 pr-3 font-medium">Titre</th>
                <th className="py-2 pr-3 font-medium">Audience</th>
                <th className="py-2 pr-3 font-medium">Statut</th>
                <th className="py-2 pr-3 text-right font-medium">Livraisons</th>
                <th className="py-2 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} className="border-b border-[var(--border)]">
                  <td className="py-2 pr-3">
                    <div className="font-medium">{a.title}</div>
                    <div className="line-clamp-1 text-[var(--muted)]">{a.body}</div>
                  </td>
                  <td className="py-2 pr-3">{AUDIENCE_LABEL[a.audience as Audience] ?? a.audience}</td>
                  <td className="py-2 pr-3">
                    <Badge tone={a.publishedAt ? 'success' : 'warning'}>
                      {a.publishedAt ? `Publiée ${formatIsoDate(a.publishedAt)}` : 'Brouillon'}
                    </Badge>
                  </td>
                  <td className="py-2 pr-3 text-right font-mono">{a._count.deliveries}</td>
                  <td className="py-2 text-right">
                    <div className="inline-flex items-center gap-2">
                      {!a.publishedAt && a.audience !== 'INDIVIDUAL' && (
                        <button
                          type="button"
                          className="text-[var(--accent)] hover:underline"
                          onClick={() => publish(a.id)}
                        >
                          Publier
                        </button>
                      )}
                      <button type="button" className="text-[var(--accent)] hover:underline" onClick={() => setAttaching({ id: a.id, label: a.title })}>
                        Pièces
                      </button>
                      <button
                        type="button"
                        className={secondaryButtonClass}
                        onClick={() => copyText(a.title, a.body)}
                      >
                        Copier
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <ReusableDialog
        open={Boolean(attaching)}
        title={attaching ? `Pièces · ${attaching.label}` : 'Pièces'}
        onClose={() => setAttaching(null)}
      >
        <div className="mx-auto max-w-2xl pt-6">
          {attaching && <DocumentAttachmentsPanel api={api} resourceType="ANNOUNCEMENT" resourceId={attaching.id} types={['GENERAL']} title="Pièces de l’annonce (dossier interne)" />}
        </div>
      </ReusableDialog>

    </div>
  )
}
