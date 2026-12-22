import { useId, useRef, useState, type KeyboardEvent } from 'react'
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

type Titling = { ids: string[]; initial: string; label: string }

/** Barre de titre : prend la place de la barre d'ajout, avec une liste de titres existants navigable au clavier. */
function TitleBar({
  initial,
  label,
  suggestions,
  busy,
  onSave,
  onClose,
}: {
  initial: string
  label: string
  suggestions: string[]
  busy: boolean
  onSave: (title: string) => void
  onClose: () => void
}) {
  const [value, setValue] = useState(initial)
  const [typed, setTyped] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [active, setActive] = useState(-1)
  const listId = useId()

  // Tant que rien n'est saisi, tous les titres sont proposés (sinon le titre prérempli masquerait les autres).
  const query = typed ? value.trim().toLocaleLowerCase('fr') : ''
  const options = suggestions.filter((title) => title.toLocaleLowerCase('fr').includes(query))
  const open = expanded && options.length > 0

  function choose(title: string) {
    setValue(title)
    setExpanded(false)
    setActive(-1)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setExpanded(true)
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((i) => (!open || i < 0 ? (step === 1 ? 0 : options.length - 1) : (i + step + options.length) % options.length))
    } else if (event.key === 'Enter' && open && options[active]) {
      event.preventDefault() // choisit le titre sans envoyer le formulaire
      choose(options[active])
    } else if (event.key === 'Escape') {
      event.preventDefault() // sinon le <dialog> parent se ferme aussi
      event.stopPropagation()
      if (open) setExpanded(false)
      else onClose()
    }
  }

  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        onSave(value)
      }}
    >
      <div className="relative min-w-0 flex-1">
        <input
          className={`${inputClass} w-full pr-9`}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setTyped(true)
            setExpanded(true)
            setActive(-1)
          }}
          onClick={() => setExpanded(true)}
          onBlur={() => setExpanded(false)}
          onKeyDown={onKeyDown}
          placeholder={`Titre de ${label} (optionnel)`}
          aria-label={`Titre de ${label}`}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
          maxLength={80}
          autoComplete="off"
          autoFocus
        />
        <Icon name="chevronDown" size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
        {open && (
          <ul
            id={listId}
            role="listbox"
            className="absolute inset-x-0 top-full z-40 mt-1 max-h-56 overflow-y-auto rounded-xs border border-[var(--border)] bg-[var(--background)] p-1 text-sm shadow-[var(--shadow-pop)]"
          >
            {options.map((title, index) => (
              <li
                key={title}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                onMouseDown={(e) => e.preventDefault()} // garde le focus dans le champ
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(title)}
                className="flex cursor-pointer items-center justify-between rounded-xs px-2.5 py-1.5 aria-selected:bg-[var(--surface-hover)]"
              >
                {title}
                {title === value && <Icon name="check" size={14} />}
              </li>
            ))}
          </ul>
        )}
      </div>
      <button type="submit" className={`${secondaryButtonClass} shrink-0`} disabled={busy}>
        Enregistrer
      </button>
      <button
        type="button"
        onClick={onClose}
        aria-label="Annuler"
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xs text-[var(--muted)] hover:bg-[var(--surface-hover)]"
      >
        <Icon name="x" size={15} />
      </button>
    </form>
  )
}

function GroupTitle({ title, busy, onRename }: { title: string; busy: boolean; onRename: (next: string) => void }) {
  return (
    <h4 className="border-b border-[var(--border)] pb-1 pl-11 pr-2 text-sm font-semibold">
      <input
        className="w-full cursor-text border-0 bg-transparent p-0 font-semibold !outline-none"
        defaultValue={title}
        aria-label={`Renommer le groupe ${title}`}
        maxLength={80}
        readOnly={busy}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== 'Escape') return
          e.preventDefault() // Échap ne doit pas fermer la fenêtre
          e.stopPropagation()
          if (e.key === 'Escape') e.currentTarget.value = title
          e.currentTarget.blur()
        }}
        onBlur={(e) => {
          const next = e.currentTarget.value.trim()
          if (next !== title) onRename(next)
        }}
      />
    </h4>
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
  const [titling, setTitling] = useState<Titling | null>(null)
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

  /** Une pièce, ou toutes celles d'un groupe quand on le renomme. */
  async function saveTitle(ids: string[], title: string) {
    const done = await writer.run(async () => {
      for (const documentId of ids) expectData(await api.updateDocumentTitleAction({ documentId, data: { title } }))
    }, 'Titre enregistré')
    if (done) setTitling(null)
    list.reload()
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

      {titling ? (
        <TitleBar
          key={titling.ids.join()}
          initial={titling.initial}
          label={titling.label}
          suggestions={titles}
          busy={writer.busy}
          onSave={(title) => saveTitle(titling.ids, title)}
          onClose={() => setTitling(null)}
        />
      ) : rows && (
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
              {group.title && (
                <GroupTitle
                  key={group.title}
                  title={group.title}
                  busy={writer.busy}
                  onRename={(next) => saveTitle(group.rows.map((r) => r.id), next)}
                />
              )}
              <ul className="divide-y divide-[var(--border)] text-sm">
                {group.rows.map((row) => {
                  const isOpening = openingId === row.id
                  return (
                    <li key={row.id} className="group flex items-center justify-between gap-2 rounded-xs px-2 py-2.5 transition hover:bg-[var(--surface-hover)]/50">
                      <button
                        type="button"
                        onClick={() => setTitling({ ids: [row.id], initial: row.title ?? '', label: `« ${row.name} »` })}
                        disabled={writer.busy}
                        aria-label={`Titre de ${row.name}`}
                        title="Titre"
                        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xs text-[var(--muted)] transition hover:bg-[var(--surface-hover)] focus-visible:opacity-100 group-hover:opacity-100 ${titling?.ids.includes(row.id) ? 'opacity-100' : 'opacity-0'}`}
                      >
                        <Icon name="plus" size={14} />
                      </button>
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
                            <p className="w-[45ch] min-w-0 truncate font-medium" title={row.name}>
                              {row.name}
                            </p>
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
          message={
            resourceType === 'PAYMENT' || resourceType === 'EXPENSE'
              ? `« ${removing.name} » ne sera plus accessible. Un justificatif de paiement ou de dépense approuvée ne peut pas être supprimé.`
              : `« ${removing.name} » ne sera plus accessible.`
          }
          confirmLabel="Supprimer"
          busy={writer.busy}
          onConfirm={remove}
          onCancel={() => setRemoving(null)}
        />
      )}
    </section>
  )
}
