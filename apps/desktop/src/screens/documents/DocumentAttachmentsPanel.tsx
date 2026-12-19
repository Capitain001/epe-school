import { useRef, useState } from 'react'
import { Badge, ConfirmDialog, dangerLinkClass, FormError, linkButtonClass, LoadingList, OfflineNotice, selectClass } from '@epe/ui'
import { DOCUMENT_TYPES, type AttachableResourceType, type DocumentType } from '@epe/types'
import type { createApi } from '../../lib/api'
import { DOCUMENT_FILE_ACCEPT, DOCUMENT_TYPE_LABEL, formatDocumentSize } from '../../lib/documentAttachments'
import { downloadDocument, uploadDocument } from '../../lib/documents'
import { formatDateTime } from '../../lib/format'
import { dataOf, expectData, useActionRunner, useApiData, type DataOf } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>
type DocumentRow = DataOf<Api['listDocumentsAction']>[number]

/**
 * Pièces jointes d'un élément (fiche élève, candidature, dépense, conseil de classe…). Réutilisable : le serveur décide
 * du droit (DOCUMENT + lecture de l'élément) et de ce qui peut être supprimé ; le panneau n'affiche que ce qu'il reçoit.
 * `types` : types proposés à l'envoi (le premier est celui par défaut).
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
  title?: string
}) {
  const list = useApiData(() => api.listDocumentsAction({ resourceType, resourceId }), [api, resourceType, resourceId])
  const writer = useActionRunner()
  const input = useRef<HTMLInputElement>(null)
  const [type, setType] = useState<DocumentType>(types[0] ?? 'GENERAL')
  const [removing, setRemoving] = useState<DocumentRow | null>(null)

  const rows = dataOf(list.result)
  const refused = list.result && !rows ? (list.result as { error?: string }).error : null

  async function choose(file: File | undefined) {
    if (input.current) input.current.value = '' // permet de rechoisir le même fichier
    if (!file) return
    const done = await writer.run(() => uploadDocument(resourceType, resourceId, type, file), 'Fichier enregistré')
    if (done) list.reload()
  }

  async function remove() {
    if (!removing) return
    const done = await writer.run(async () => expectData(await api.removeDocumentAction({ documentId: removing.id })), 'Fichier supprimé')
    setRemoving(null)
    if (done) list.reload()
  }

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        {rows && (
          <div className="flex items-center gap-2 text-sm">
            <select className={`${selectClass} w-auto`} value={type} onChange={(e) => setType(e.target.value as DocumentType)} aria-label="Type de document" disabled={writer.busy}>
              {types.map((value) => (
                <option key={value} value={value}>
                  {DOCUMENT_TYPE_LABEL[value]}
                </option>
              ))}
            </select>
            <button type="button" className={linkButtonClass} onClick={() => input.current?.click()} disabled={writer.busy}>
              Ajouter un fichier
            </button>
            <input ref={input} type="file" accept={DOCUMENT_FILE_ACCEPT} className="hidden" onChange={(e) => choose(e.target.files?.[0])} />
          </div>
        )}
      </div>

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
        <ul className="divide-y divide-[var(--border)] text-sm">
          {rows?.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="truncate">{row.name}</p>
                <p className="text-xs text-[var(--muted)]">
                  {formatDocumentSize(row.sizeBytes)} · {formatDateTime(new Date(row.createdAt).toISOString())}
                  {row.uploadedBy ? ` · ${row.uploadedBy.firstName} ${row.uploadedBy.lastName}` : ''}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                {row.type !== 'GENERAL' && <Badge>{DOCUMENT_TYPE_LABEL[row.type as DocumentType] ?? row.type}</Badge>}
                <button type="button" className={linkButtonClass} onClick={() => writer.run(() => downloadDocument(row.id, row.name))} disabled={writer.busy}>
                  Télécharger
                </button>
                <button type="button" className={dangerLinkClass} onClick={() => setRemoving(row)} disabled={writer.busy}>
                  Supprimer
                </button>
              </div>
            </li>
          ))}
        </ul>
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
