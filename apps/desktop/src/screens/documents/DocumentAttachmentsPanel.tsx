import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Badge, ConfirmDialog, FormError, Icon, inputClass, linkButtonClass, LoadingList, OfflineNotice, secondaryButtonClass, selectClass, Spinner } from '@epe/ui'
import { DOCUMENT_TYPES, type AttachableResourceType, type DocumentType } from '@epe/types'
import type { createApi } from '../../lib/api'
import {
  DOCUMENT_FILE_ACCEPT,
  DOCUMENT_TYPE_LABEL,
  formatDocumentSize,
  getDocumentExtension,
  getDocumentKind,
  groupDocumentsByTitle,
} from '../../lib/documentAttachments'
import { downloadDocument, openDocument, uploadDocument } from '../../lib/documents'
import { formatDateTime } from '../../lib/format'
import { dataOf, expectData, useActionRunner, useApiData, type DataOf } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>
type DocumentRow = DataOf<Api['getDocumentsAction']>[number]

/** Icône visuelle dédiée au format du fichier (reconnue par son extension). */
function DocumentFileIcon({ name }: { name: string }) {
  const kind = getDocumentKind(name)
  const ext = getDocumentExtension(name).toUpperCase()

  if (kind === 'pdf') {
    return (
      <span
        className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-xs border border-[var(--danger)]/30 bg-[var(--danger)]/10 text-[var(--danger)]"
        aria-hidden="true"
      >
        <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6" />
        </svg>
        <span className="text-[9px] font-bold leading-none tracking-tight">PDF</span>
      </span>
    )
  }

  if (kind === 'image') {
    return (
      <span
        className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-xs border border-[var(--success)]/30 bg-[var(--success)]/10 text-[var(--success)]"
        aria-hidden="true"
      >
        <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <path d="m21 15-5-5L5 21" />
        </svg>
        <span className="text-[9px] font-bold leading-none tracking-tight">{ext.slice(0, 4) || 'IMG'}</span>
      </span>
    )
  }

  if (kind === 'word') {
    return (
      <span
        className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-xs border border-[var(--accent)]/30 bg-[var(--accent)]/10 text-[var(--accent)]"
        aria-hidden="true"
      >
        <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6M8 13h8M8 17h5" />
        </svg>
        <span className="text-[9px] font-bold leading-none tracking-tight">DOC</span>
      </span>
    )
  }

  return (
    <span
      className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-xs border border-[var(--border)] bg-[var(--surface-hover)] text-[var(--muted)]"
      aria-hidden="true"
    >
      <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6" />
      </svg>
      {ext && <span className="text-[9px] font-semibold leading-none tracking-tight">{ext.slice(0, 4)}</span>}
    </span>
  )
}

/** Bouton « + » au survol d'une pièce : popover pour lui donner (ou retirer) un titre. */
function TitleButton({
  row,
  suggestions,
  busy,
  onSave,
}: {
  row: DocumentRow
  suggestions: string[]
  busy: boolean
  onSave: (title: string) => Promise<boolean>
}) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const listId = `titres-${row.id}`

  useEffect(() => {
    if (!open) return
    const onPointer = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    return () => document.removeEventListener('mousedown', onPointer)
  }, [open])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (await onSave(value)) setOpen(false)
  }

  return (
    <div
      ref={root}
      className="relative shrink-0"
      onKeyDown={(event) => {
        if (!open || event.key !== 'Escape') return
        event.stopPropagation() // Échap ferme le popover, pas la fenêtre qui le contient
        setOpen(false)
      }}
    >
      <button
        type="button"
        onClick={() => {
          setValue(row.title ?? '')
          setOpen((current) => !current)
        }}
        disabled={busy}
        aria-label={`Titre de ${row.name}`}
        aria-expanded={open}
        title="Titre"
        className={`inline-flex h-7 w-7 items-center justify-center rounded-xs text-[var(--muted)] transition hover:bg-[var(--surface-hover)] focus-visible:opacity-100 group-hover:opacity-100 ${open ? 'opacity-100' : 'opacity-0'}`}
      >
        <Icon name="plus" size={14} />
      </button>
      {open && (
        <form
          onSubmit={submit}
          className="absolute left-0 top-full z-40 mt-1 flex w-72 items-center gap-2 rounded-xs border border-[var(--border)] bg-[var(--background)] p-2 shadow-[var(--shadow-pop)]"
        >
          <input
            className={`${inputClass} min-w-0 flex-1`}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Titre (optionnel)"
            aria-label="Titre"
            maxLength={80}
            list={listId}
            autoFocus
          />
          <datalist id={listId}>
            {suggestions.map((title) => (
              <option key={title} value={title} />
            ))}
          </datalist>
          <button type="submit" className={linkButtonClass} disabled={busy}>
            Enregistrer
          </button>
        </form>
      )}
    </div>
  )
}

/**
 * Pièces jointes d'un élément (fiche élève, candidature, dépense, conseil de classe…). Réutilisable : le serveur décide
 * du droit (DOCUMENT + lecture de l'élément) et de ce qui peut être supprimé ; le panneau n'affiche que ce qu'il reçoit.
 * Cliquer sur un document l'ouvre dans l'application système dédiée (après contrôle d'accès serveur).
 */
export function DocumentAttachmentsPanel({
  api,
  resourceType,
  resourceId,
  types = DOCUMENT_TYPES,
  title = 'Pièces jointes',
}: {
  api: Api
  resourceType: AttachableResourceType
  resourceId: string
  types?: readonly DocumentType[]
  title?: string | null
}) {
  const list = useApiData(() => api.getDocumentsAction({ resourceType, resourceId }), [api, resourceType, resourceId])
  const writer = useActionRunner()
  const input = useRef<HTMLInputElement>(null)
  const [type, setType] = useState<DocumentType>(types[0] ?? 'GENERAL')
  const [removing, setRemoving] = useState<DocumentRow | null>(null)
  const [openingId, setOpeningId] = useState<string | null>(null)

  const rows = dataOf(list.result)
  const refused = list.result && !rows ? (list.result as { error?: string }).error : null

  const groups = groupDocumentsByTitle(rows ?? [])
  const titles = groups.flatMap((group) => (group.title ? [group.title] : []))

  async function choose(file: File | undefined) {
    if (input.current) input.current.value = '' // permet de rechoisir le même fichier
    if (!file) return
    const done = await writer.run(() => uploadDocument(resourceType, resourceId, type, file), 'Fichier enregistré')
    if (done) list.reload()
  }

  async function open(row: DocumentRow) {
    setOpeningId(row.id)
    try {
      await writer.run(() => openDocument(row.id, row.name))
    } finally {
      setOpeningId(null)
    }
  }

  async function saveTitle(documentId: string, title: string) {
    const done = await writer.run(
      async () => expectData(await api.updateDocumentTitleAction({ documentId, data: { title } })),
      'Titre enregistré',
    )
    if (done) list.reload()
    return Boolean(done)
  }

  async function remove() {
    if (!removing) return
    const done = await writer.run(async () => expectData(await api.removeDocumentAction({ documentId: removing.id })), 'Fichier supprimé')
    setRemoving(null)
    if (done) list.reload()
  }

  return (
    <section className="space-y-4">
      {title && (
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          {title} {rows && <Badge>{rows.length}</Badge>}
        </h3>
      )}

      {rows && (
        <div className="flex items-center gap-2">
          <select
            className={`${selectClass} flex-1`}
            value={type}
            onChange={(e) => setType(e.target.value as DocumentType)}
            aria-label="Type de document"
            disabled={writer.busy}
          >
            {types.map((value) => (
              <option key={value} value={value}>
                {DOCUMENT_TYPE_LABEL[value]}
              </option>
            ))}
          </select>
          <button type="button" className={`${secondaryButtonClass} shrink-0`} onClick={() => input.current?.click()} disabled={writer.busy}>
            <Icon name="plus" size={14} />
            Ajouter un fichier
          </button>
          <input ref={input} type="file" accept={DOCUMENT_FILE_ACCEPT} className="hidden" onChange={(e) => choose(e.target.files?.[0])} />
        </div>
      )}

      <FormError message={writer.error} />
      {list.loading && !list.result ? (
        <LoadingList rows={2} />
      ) : list.offline ? (
        <OfflineNotice onRetry={list.reload} />
      ) : refused ? (
        <p className="text-xs text-[var(--muted)]">{refused}</p>
      ) : rows && rows.length === 0 ? (
        <p className="text-xs text-[var(--muted)]">Aucun fichier. PDF, JPEG, PNG ou Word, 10 Mo au maximum.</p>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <div key={group.key}>
              {group.title && <h4 className="border-b border-[var(--border)] pb-1 pl-9 text-sm font-semibold">{group.title}</h4>}
            <ul className="divide-y divide-[var(--border)] text-sm">
              {group.rows.map((row) => {
                const isOpening = openingId === row.id
                return (
                  <li key={row.id} className="group flex items-center justify-between gap-2 rounded-xs py-2.5 transition hover:bg-[var(--surface-hover)]/50">
                    <TitleButton row={row} suggestions={titles} busy={writer.busy} onSave={(title) => saveTitle(row.id, title)} />
                    <button
                      type="button"
                      onClick={() => open(row)}
                      disabled={writer.busy}
                      title="Ouvrir dans l’application dédiée"
                      className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:opacity-60"
                    >
                      {isOpening ? (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xs border border-[var(--border)]">
                          <Spinner size={14} />
                        </span>
                      ) : (
                        <DocumentFileIcon name={row.name} />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 items-center gap-2">
                          <p className="min-w-0 truncate font-medium">{row.name}</p>
                          {row.type !== 'GENERAL' && <Badge>{DOCUMENT_TYPE_LABEL[row.type as DocumentType] ?? row.type}</Badge>}
                        </div>
                        <p className="truncate text-xs text-[var(--muted)]">
                          {formatDocumentSize(row.sizeBytes)} · {formatDateTime(new Date(row.createdAt).toISOString())}
                          {row.uploadedBy ? ` · ${row.uploadedBy.firstName} ${row.uploadedBy.lastName}` : ''}
                        </p>
                      </div>
                    </button>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        className={linkButtonClass}
                        onClick={() => writer.run(() => downloadDocument(row.id, row.name))}
                        disabled={writer.busy}
                      >
                        Enregistrer
                      </button>
                      <button
                        type="button"
                        onClick={() => setRemoving(row)}
                        disabled={writer.busy}
                        aria-label={`Supprimer ${row.name}`}
                        title="Supprimer"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-xs text-[var(--muted)] transition hover:bg-[var(--danger)]/10 hover:text-[var(--danger)] disabled:opacity-50"
                      >
                        <Icon name="x" size={15} />
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
            </div>
          ))}
        </div>
      )}

      {removing && (
        <ConfirmDialog
          title="Supprimer ce fichier ?"
          message={`« ${removing.name} » ne sera plus accessible. Un justificatif de paiement ou de dépense approuvée ne peut pas être supprimé.`}
          confirmLabel="Supprimer"
          busy={writer.busy}
          onConfirm={remove}
          onCancel={() => setRemoving(null)}
        />
      )}
    </section>
  )
}
