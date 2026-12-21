// Étape 3 de l'import élèves : aperçu tabulaire vérifié par le serveur et décisions ligne par ligne.
import { useMemo, useState } from 'react'
import {
  Badge,
  Banner,
  buttonClass,
  dangerLinkClass,
  Icon,
  secondaryButtonClass,
  selectClass,
  Spinner,
} from '@epe/ui'
import { downloadCsv } from '../../lib/exportTable'
import {
  isRowDecisionComplete,
  matchesPreviewFilter,
  summarizePreviewState,
  type PreviewFilter,
  type PreviewRowAction,
  type RowDecision,
} from '../../lib/importWizardState'
import { GUARDIAN_RELATIONSHIP_LABEL, type GuardianRelationship } from '../../lib/peopleLot2'

export type PreviewStudentRow = {
  rowNumber: number
  action: PreviewRowAction
  data: Record<string, unknown>
  errors: { field: string; message: string }[]
  notice: string | null
  existingStudent: { id: string; matricule: string; exitDate: string | null } | null
  guardianMatch: {
    kind: 'CREATE' | 'REUSE' | 'CONFIRM'
    guardianId?: string
    displayName?: string
    existingDisplayName?: string
    phone?: string
    message?: string
  } | null
}

const FIELD_LABEL: Record<string, string> = {
  firstName: 'Prénom',
  lastName: 'Nom',
  matricule: 'Matricule',
  sex: 'Sexe',
  dateOfBirth: 'Date de naissance',
  birthPlace: 'Lieu de naissance',
  nationalId: 'Identifiant national',
  classroomName: 'Classe',
  guardianLastName: 'Nom du tuteur',
  guardianFirstName: 'Prénom du tuteur',
  guardianPhone: 'Téléphone du tuteur',
  guardianRelationship: 'Lien du tuteur',
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function formatDateFr(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

type GuardianPayload = {
  firstName?: string
  lastName?: string
  phone?: string
  relationship?: GuardianRelationship
}

function readGuardian(data: Record<string, unknown>): GuardianPayload | null {
  const g = data.guardian
  if (g && typeof g === 'object') return g as GuardianPayload
  const last = asText(data.guardianLastName)
  const first = asText(data.guardianFirstName)
  const phone = asText(data.guardianPhone)
  if (!last && !first && !phone) return null
  return { firstName: first, lastName: last, phone }
}

export function ImportPreviewStep({
  fileName,
  rows,
  decisions,
  busy,
  onDecisionChange,
  onBackToMapping,
  onCancelDraft,
  onConfirm,
}: {
  fileName: string
  rows: readonly PreviewStudentRow[]
  decisions: Record<string, RowDecision>
  busy: boolean
  onDecisionChange: (rowNumber: number, patch: Partial<RowDecision>) => void
  onBackToMapping: () => void
  onCancelDraft: () => void
  onConfirm: () => void
}) {
  const [filter, setFilter] = useState<PreviewFilter>('ALL')

  const summary = useMemo(() => summarizePreviewState(rows, decisions), [rows, decisions])
  const visibleRows = useMemo(
    () => rows.filter((row) => matchesPreviewFilter(row, filter)),
    [rows, filter],
  )
  const errorRows = useMemo(() => rows.filter((row) => row.action === 'ERROR'), [rows])

  const filters: { id: PreviewFilter; label: string; count: number }[] = [
    { id: 'ALL', label: 'Toutes', count: summary.totalCount },
    { id: 'CREATE', label: 'À créer', count: summary.totalCount - summary.decideCount - summary.errorCount },
    { id: 'DECIDE', label: 'À décider', count: summary.decideCount },
    { id: 'ERROR', label: 'Erreurs', count: summary.errorCount },
  ]

  function exportErrors() {
    downloadCsv(
      `erreurs-${fileName.replace(/\.xlsx$/i, '.csv')}`,
      ['Ligne', 'Champ', 'Motif'],
      errorRows.flatMap((row) =>
        row.errors.map((err) => [row.rowNumber, FIELD_LABEL[err.field] ?? err.field, err.message]),
      ),
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Aperçu avant création ({fileName})</h3>
          <p className="text-xs text-[var(--muted)] tabular-nums">
            {summary.applicableCount} fiche{summary.applicableCount > 1 ? 's' : ''} prête{summary.applicableCount > 1 ? 's' : ''}
            {summary.readmitCount > 0 ? ` (dont ${summary.readmitCount} réadmission${summary.readmitCount > 1 ? 's' : ''})` : ''}
            {summary.skippedCount > 0 ? ` · ${summary.skippedCount} ignorée${summary.skippedCount > 1 ? 's' : ''}` : ''}
            {summary.errorCount > 0 ? ` · ${summary.errorCount} en erreur` : ''}
          </p>
        </div>

        <div className="inline-flex rounded-xs border border-[var(--border)] p-0.5" role="tablist" aria-label="Filtrer l’aperçu">
          {filters.map((item) => {
            const active = filter === item.id
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(item.id)}
                className={`rounded-xs px-2.5 py-1 text-xs tabular-nums transition ${
                  active
                    ? 'bg-[var(--accent)] font-medium text-[var(--accent-foreground)]'
                    : 'text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]'
                }`}
              >
                {item.label} ({item.count})
              </button>
            )
          })}
        </div>
      </div>

      {summary.unresolvedCount > 0 && (
        <Banner tone="warning">
          {summary.unresolvedCount} ligne{summary.unresolvedCount > 1 ? 's demandent' : ' demande'} votre décision ci-dessous avant de pouvoir confirmer l’import.
        </Banner>
      )}

      {summary.unresolvedCount === 0 && summary.applicableCount === 0 && (
        <Banner tone="danger">
          Aucune fiche ne peut être importée ({summary.errorCount} erreur{summary.errorCount > 1 ? 's' : ''}, {summary.skippedCount} ignorée{summary.skippedCount > 1 ? 's' : ''}). Corrigez le fichier ou modifiez vos choix.
        </Banner>
      )}

      {summary.unresolvedCount === 0 && summary.applicableCount > 0 && summary.errorCount > 0 && (
        <Banner tone="warning">
          Les {summary.errorCount} ligne{summary.errorCount > 1 ? 's' : ''} en erreur ne seront pas importées ; seules les{' '}
          <span className="font-medium">{summary.applicableCount}</span> fiche{summary.applicableCount > 1 ? 's' : ''} retenue{summary.applicableCount > 1 ? 's' : ''} seront enregistrées.
        </Banner>
      )}

      <div className="max-h-[420px] overflow-auto rounded-xs border border-[var(--border)]">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 z-10 bg-[var(--background)]">
            <tr className="border-b border-[var(--border)] bg-[var(--surface-hover)]/50 text-[var(--muted)]">
              <th className="w-12 px-3 py-2 font-medium">#</th>
              <th className="px-3 py-2 font-medium">Élève</th>
              <th className="px-3 py-2 font-medium">Naissance & sexe</th>
              <th className="px-3 py-2 font-medium">Classe</th>
              <th className="px-3 py-2 font-medium">Tuteur</th>
              <th className="min-w-64 px-3 py-2 font-medium">Statut & décision</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {visibleRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-[var(--muted)]">
                  Aucune ligne dans ce filtre.
                </td>
              </tr>
            ) : (
              visibleRows.map((row) => {
                const lastName = asText(row.data.lastName)
                const firstName = asText(row.data.firstName)
                const matricule = asText(row.data.matricule)
                const sexRaw = asText(row.data.sex)
                const sexLabel = sexRaw === 'MALE' || sexRaw === 'M' ? 'M' : sexRaw === 'FEMALE' || sexRaw === 'F' ? 'F' : ''
                const dob = asText(row.data.dateOfBirth)
                const birthPlace = asText(row.data.birthPlace)
                const classroomName = asText(row.data.classroomName)
                const guardian = readGuardian(row.data)
                const decision = decisions[String(row.rowNumber)]
                const pendingDecision = !isRowDecisionComplete(row, decision)

                return (
                  <tr
                    key={row.rowNumber}
                    className={
                      row.action === 'ERROR'
                        ? 'bg-[var(--danger-soft)]/30'
                        : pendingDecision
                          ? 'bg-[var(--warning-soft)]/30'
                          : undefined
                    }
                  >
                    <td className="px-3 py-2.5 align-top tabular-nums text-[var(--muted)]">#{row.rowNumber}</td>

                    <td className="px-3 py-2.5 align-top">
                      <span className="block font-medium text-[var(--foreground)]">
                        {lastName || firstName ? `${lastName.toUpperCase()} ${firstName}`.trim() : '—'}
                      </span>
                      <span className="block text-[var(--muted)] tabular-nums">
                        {matricule ? `Mat. ${matricule}` : 'Matricule auto'}
                      </span>
                    </td>

                    <td className="px-3 py-2.5 align-top text-[var(--muted)]">
                      <span className="block tabular-nums">
                        {dob ? formatDateFr(dob) : 'Date absente'}
                        {sexLabel ? ` · ${sexLabel}` : ''}
                      </span>
                      {birthPlace && <span className="block truncate max-w-36">{birthPlace}</span>}
                    </td>

                    <td className="px-3 py-2.5 align-top">
                      {classroomName ? (
                        <Badge tone="neutral">{classroomName}</Badge>
                      ) : (
                        <span className="text-[var(--muted)]">Sans classe</span>
                      )}
                    </td>

                    <td className="px-3 py-2.5 align-top">
                      {guardian ? (
                        <div className="space-y-0.5">
                          <span className="block font-medium text-[var(--foreground)]">
                            {`${guardian.firstName ?? ''} ${guardian.lastName ?? ''}`.trim()}
                          </span>
                          <span className="block text-[var(--muted)] tabular-nums">
                            {guardian.phone ?? '—'}
                            {guardian.relationship ? ` · ${GUARDIAN_RELATIONSHIP_LABEL[guardian.relationship]}` : ''}
                          </span>
                          {row.guardianMatch?.kind === 'REUSE' && (
                            <Badge tone="accent">Tuteur existant réutilisé</Badge>
                          )}
                        </div>
                      ) : (
                        <span className="text-[var(--muted)]">—</span>
                      )}
                    </td>

                    <td className="px-3 py-2.5 align-top">
                      {row.action === 'ERROR' && (
                        <div className="space-y-1">
                          <Badge tone="danger">Erreur</Badge>
                          <ul className="space-y-0.5 text-[var(--danger)]">
                            {row.errors.map((err, idx) => (
                              <li key={idx}>
                                {FIELD_LABEL[err.field] ? `${FIELD_LABEL[err.field]} : ` : ''}
                                {err.message}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {row.action === 'CREATE' && row.guardianMatch?.kind !== 'CONFIRM' && (
                        <Badge tone="success">À créer</Badge>
                      )}

                      {row.action === 'FORMER_STUDENT' && (
                        <div className="space-y-1.5">
                          <Badge tone="warning">Ancien élève</Badge>
                          {row.notice && <p className="text-[var(--foreground)]">{row.notice}</p>}
                          <select
                            className={`${selectClass} !h-7 text-xs`}
                            aria-label={`Décision pour la ligne ${row.rowNumber}`}
                            value={decision?.student ?? ''}
                            onChange={(e) =>
                              onDecisionChange(row.rowNumber, {
                                student: (e.target.value || undefined) as RowDecision['student'],
                              })
                            }
                          >
                            <option value="">Choisir une action…</option>
                            <option value="READMIT">Réadmettre l’élève existant</option>
                            <option value="SKIP">Ignorer cette ligne</option>
                          </select>
                        </div>
                      )}

                      {row.action === 'HOMONYM' && (
                        <div className="space-y-1.5">
                          <Badge tone="warning">Homonyme</Badge>
                          {row.notice && <p className="text-[var(--foreground)]">{row.notice}</p>}
                          <select
                            className={`${selectClass} !h-7 text-xs`}
                            aria-label={`Décision homonyme pour la ligne ${row.rowNumber}`}
                            value={decision?.student ?? ''}
                            onChange={(e) =>
                              onDecisionChange(row.rowNumber, {
                                student: (e.target.value || undefined) as RowDecision['student'],
                              })
                            }
                          >
                            <option value="">Choisir une action…</option>
                            <option value="CREATE">Autre élève (créer une nouvelle fiche)</option>
                            <option value="SKIP">Même élève (ignorer cette ligne)</option>
                          </select>
                        </div>
                      )}

                      {row.action !== 'ERROR' &&
                        decision?.student !== 'SKIP' &&
                        row.guardianMatch?.kind === 'CONFIRM' && (
                          <div className="mt-2 space-y-1.5">
                            <Badge tone="warning">Tuteur proche</Badge>
                            {row.guardianMatch.message && (
                              <p className="text-[var(--foreground)]">{row.guardianMatch.message}</p>
                            )}
                            <select
                              className={`${selectClass} !h-7 text-xs`}
                              aria-label={`Décision tuteur pour la ligne ${row.rowNumber}`}
                              value={decision?.guardian ?? ''}
                              onChange={(e) =>
                                onDecisionChange(row.rowNumber, {
                                  guardian: (e.target.value || undefined) as RowDecision['guardian'],
                                })
                              }
                            >
                              <option value="">Choisir pour ce tuteur…</option>
                              <option value="REUSE">
                                Réutiliser {row.guardianMatch.existingDisplayName ?? 'le tuteur existant'}
                              </option>
                              <option value="NEW">Créer un nouveau tuteur</option>
                            </select>
                          </div>
                        )}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={secondaryButtonClass} disabled={busy} onClick={onBackToMapping}>
            <Icon name="chevronLeft" size={14} />
            Modifier les colonnes
          </button>
          {errorRows.length > 0 && (
            <button type="button" className={secondaryButtonClass} disabled={busy} onClick={exportErrors}>
              Exporter les erreurs (CSV)
            </button>
          )}
          <button type="button" className={dangerLinkClass} disabled={busy} onClick={onCancelDraft}>
            Abandonner
          </button>
        </div>

        <button
          type="button"
          className={buttonClass}
          disabled={busy || !summary.canConfirm}
          onClick={onConfirm}
        >
          {busy ? <Spinner size={14} /> : <Icon name="plus" size={14} />}
          Importer {summary.applicableCount} élève{summary.applicableCount > 1 ? 's' : ''}
        </button>
      </div>
    </div>
  )
}
