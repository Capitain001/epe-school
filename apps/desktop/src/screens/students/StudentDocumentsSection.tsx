// Section « Pièces » de la fiche élève (Lot 7) :
//   1. Suivi non bloquant « fourni / à fournir » (5 pièces usuelles) ;
//   2. Fichiers joints T2a (`DocumentAttachmentsPanel`).
import { Badge, FormError } from '@epe/ui'
import type { createApi } from '../../lib/api'
import {
  countProvidedDocuments,
  STUDENT_REQUIRED_DOCUMENTS,
  type StudentDocumentChecklistState,
  type StudentDocumentKey,
} from '../../lib/studentProfileView'
import { expectData, useActionRunner } from '../../lib/useApiData'
import { DocumentAttachmentsPanel } from '../documents/DocumentAttachmentsPanel'

type Api = ReturnType<typeof createApi>

export function StudentDocumentsSection({
  api,
  studentId,
  checklist,
  onChecklistUpdated,
}: {
  api: Api
  studentId: string
  checklist: StudentDocumentChecklistState
  onChecklistUpdated: () => void
}) {
  const writer = useActionRunner()
  const { provided, total } = countProvidedDocuments(checklist)

  async function toggleDoc(key: StudentDocumentKey, checked: boolean) {
    const next: StudentDocumentChecklistState = { ...checklist, [key]: checked }
    const done = await writer.run(
      async () =>
        expectData(
          await api.upsertStudentProfileDetailsAction({
            studentId,
            documentChecklist: next,
          }),
        ),
      'Liste des pièces mise à jour',
    )
    if (done) onChecklistUpdated()
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            Pièces à fournir
            <Badge tone={provided === total ? 'success' : 'neutral'}>
              {provided}/{total}
            </Badge>
          </h3>
          <span className="text-xs text-[var(--muted)]">Suivi non bloquant</span>
        </div>

        <ul className="divide-y divide-[var(--border)] rounded-xs border border-[var(--border)] text-sm">
          {STUDENT_REQUIRED_DOCUMENTS.map((doc) => {
            const checked = checklist[doc.key] === true
            return (
              <li key={doc.key} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <label className="flex flex-1 cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded-xs border border-[var(--border)] accent-[var(--accent)]"
                    checked={checked}
                    disabled={writer.busy}
                    onChange={(e) => toggleDoc(doc.key, e.target.checked)}
                  />
                  <span>{doc.label}</span>
                </label>
                <Badge tone={checked ? 'success' : 'warning'}>
                  {checked ? 'Fourni' : 'À fournir'}
                </Badge>
              </li>
            )
          })}
        </ul>
        <FormError message={writer.error} />
      </section>

      <section className="border-t border-[var(--border)] pt-5">
        <DocumentAttachmentsPanel
          api={api}
          resourceType="STUDENT"
          resourceId={studentId}
          types={['GENERAL', 'PROFILE', 'MEDICAL', 'DISCIPLINE']}
          title="Fichiers joints au dossier"
        />
      </section>
    </div>
  )
}
