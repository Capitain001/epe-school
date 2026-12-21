// Dialogue d'inscription en lot unifié (Lot 4) :
//   - mode classe unique (depuis la sélection dans « Dossiers / Sans classe »),
//   - mode multi-classes (enchaînement depuis l'import quand la colonne Classe était présente).
// Aperçu sans écriture (dryRun) automatique, panneau latéral d'aide (`HelpDrawerButton`),
// une seule action primaire désactivée en cas de refus ou de dépassement d'effectif.
import { useEffect, useMemo, useState } from 'react'
import {
  Badge,
  Banner,
  buttonClass,
  dangerLinkClass,
  FormError,
  HelpDrawerButton,
  Icon,
  inputClass,
  ReusableDialog,
  secondaryButtonClass,
  selectClass,
  Spinner,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import {
  BULK_MOVEMENT_OPTIONS,
  describeBulkPreviewSummary,
  type BulkMovementType,
} from '../../lib/bulkEnrollmentSelection'
import { formatAmount } from '../../lib/financeLot6'
import { expectData, useActionRunner } from '../../lib/useApiData'
import { STUDENT_HELP } from '../../content/studentHelp'
import type { ClassroomChoice } from './StudentDrawer'

type Api = ReturnType<typeof createApi>

export type BulkEnrollmentSource =
  | { mode: 'single'; studentIds: string[] }
  | {
      mode: 'multi'
      assignments: { studentId: string; classroomId: string }[]
      unmatchedGroups: { classroomName: string; count: number }[]
    }

type BulkPreviewData = Awaited<ReturnType<Api['enrollStudentsInBulkAction']>> extends infer R
  ? R extends { data: infer D }
    ? D
    : never
  : never

function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

export function BulkEnrollmentDialog({
  api,
  open,
  source,
  classrooms,
  defaultEntryDate,
  onClose,
  onCompleted,
}: {
  api: Api
  open: boolean
  source: BulkEnrollmentSource | null
  classrooms: readonly ClassroomChoice[]
  defaultEntryDate?: string | null
  onClose: () => void
  onCompleted: () => void
}) {
  const writer = useActionRunner()
  const [classroomId, setClassroomId] = useState('')
  const [activeAssignments, setActiveAssignments] = useState<{ studentId: string; classroomId: string }[]>([])
  const [activeStudentIds, setActiveStudentIds] = useState<string[]>([])
  const [movementType, setMovementType] = useState<BulkMovementType>('NEW_ENROLLMENT')
  const [entryDate, setEntryDate] = useState(defaultEntryDate || todayIso())
  const [generateFees, setGenerateFees] = useState(false)
  const [preview, setPreview] = useState<BulkPreviewData | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [previewBusy, setPreviewBusy] = useState(false)

  // Initialise l'état local à chaque ouverture
  useEffect(() => {
    if (!open || !source) return
    setMovementType('NEW_ENROLLMENT')
    setEntryDate(defaultEntryDate || todayIso())
    setGenerateFees(false)
    setPreview(null)
    setPreviewError(null)
    if (source.mode === 'single') {
      setActiveStudentIds(source.studentIds)
      setActiveAssignments([])
      setClassroomId((prev) => (prev && classrooms.some((c) => c.id === prev) ? prev : classrooms[0]?.id ?? ''))
    } else {
      setActiveAssignments(source.assignments)
      setActiveStudentIds([])
      setClassroomId('')
    }
  }, [open, source, classrooms, defaultEntryDate])

  const effectiveAssignments = useMemo(() => {
    if (!source) return []
    if (source.mode === 'multi') return activeAssignments
    if (!classroomId) return []
    return activeStudentIds.map((studentId) => ({ studentId, classroomId }))
  }, [source, activeAssignments, activeStudentIds, classroomId])

  // Rafraîchit automatiquement l'aperçu sans écriture (dryRun: true)
  useEffect(() => {
    if (!open || !source || effectiveAssignments.length === 0) {
      setPreview(null)
      return
    }
    let cancelled = false
    setPreviewBusy(true)
    setPreviewError(null)

    const payload =
      source.mode === 'single'
        ? {
            classroomId,
            studentIds: activeStudentIds,
            movementType,
            entryDate,
            generateFees,
            dryRun: true as const,
          }
        : {
            assignments: activeAssignments,
            movementType,
            entryDate,
            generateFees,
            dryRun: true as const,
          }

    api
      .enrollStudentsInBulkAction(payload)
      .then((res) => {
        if (cancelled) return
        setPreview(expectData(res))
      })
      .catch((error) => {
        if (cancelled) return
        setPreview(null)
        setPreviewError(error instanceof Error ? error.message : 'Impossible de calculer l’aperçu.')
      })
      .finally(() => {
        if (!cancelled) setPreviewBusy(false)
      })

    return () => {
      cancelled = true
    }
  }, [open, source, effectiveAssignments.length, classroomId, activeStudentIds, activeAssignments, movementType, entryDate, generateFees, api])

  function removeStudent(studentId: string) {
    if (!source) return
    if (source.mode === 'single') {
      setActiveStudentIds((prev) => prev.filter((id) => id !== studentId))
    } else {
      setActiveAssignments((prev) => prev.filter((a) => a.studentId !== studentId))
    }
  }

  async function confirmBulkEnrollment() {
    if (!source || !preview?.counts.canCommit) return
    const payload =
      source.mode === 'single'
        ? {
            classroomId,
            studentIds: activeStudentIds,
            movementType,
            entryDate,
            generateFees,
            dryRun: false as const,
          }
        : {
            assignments: activeAssignments,
            movementType,
            entryDate,
            generateFees,
            dryRun: false as const,
          }

    const done = await writer.run(async () => {
      expectData(await api.enrollStudentsInBulkAction(payload))
    }, 'Inscriptions enregistrées')

    if (done) {
      onCompleted()
      onClose()
    }
  }

  const banner = preview ? describeBulkPreviewSummary(preview.counts) : null

  return (
    <ReusableDialog
      open={open}
      title={source?.mode === 'multi' ? 'Inscrire en lot par classe' : 'Inscrire les élèves sélectionnés'}
      onClose={onClose}
      closeDisabled={writer.busy}
    >
      <div className="mx-auto max-w-5xl space-y-6 pt-6">
        {/* Paramètres de l'inscription (à plat, 1 ligne) */}
        <div className="flex flex-wrap items-end gap-4 border-b border-[var(--border)] pb-5">
          {source?.mode === 'single' && (
            <label className="min-w-52 flex-1 space-y-1 text-xs">
              <span className="font-medium text-[var(--muted)]">Classe cible</span>
              <select
                className={selectClass}
                value={classroomId}
                onChange={(e) => setClassroomId(e.target.value)}
                disabled={writer.busy}
              >
                {classrooms.length === 0 && <option value="">Aucune classe disponible</option>}
                {classrooms.map((c) => {
                  const rem = c.maxStudents === null ? 'illimité' : `${Math.max(0, c.maxStudents - c.enrolled)} place(s)`
                  return (
                    <option key={c.id} value={c.id}>
                      {c.name} — {c.enrolled}
                      {c.maxStudents !== null ? `/${c.maxStudents}` : ''} ({rem})
                    </option>
                  )
                })}
              </select>
            </label>
          )}

          <label className="w-52 space-y-1 text-xs">
            <span className="font-medium text-[var(--muted)]">Type de mouvement</span>
            <select
              className={selectClass}
              value={movementType}
              onChange={(e) => setMovementType(e.target.value as BulkMovementType)}
              disabled={writer.busy}
            >
              {BULK_MOVEMENT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="w-40 space-y-1 text-xs">
            <span className="font-medium text-[var(--muted)]">Date d’entrée</span>
            <input
              type="date"
              className={inputClass}
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              disabled={writer.busy}
            />
          </label>

          <div className="flex items-center gap-2 pb-1">
            <HelpDrawerButton
              entry={STUDENT_HELP['enrollment.bulk']}
              label="Voir les règles de l’inscription en lot"
            />
          </div>
        </div>

        {/* Option frais explicite (désactivée par défaut) */}
        <label className="flex items-center gap-2.5 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 rounded-xs border border-[var(--border)] accent-[var(--accent)]"
            checked={generateFees}
            onChange={(e) => setGenerateFees(e.target.checked)}
            disabled={writer.busy}
          />
          <span>
            Générer les frais de scolarité applicables{' '}
            <span className="text-xs text-[var(--muted)]">(désactivé par défaut à l’amorçage)</span>
          </span>
        </label>

        {source?.mode === 'multi' && source.unmatchedGroups.length > 0 && (
          <Banner tone="warning">
            Classes non retrouvées dans l’année en cours :{' '}
            {source.unmatchedGroups.map((g) => `${g.classroomName} (${g.count})`).join(', ')}. Ces élèves restent « Sans classe ».
          </Banner>
        )}

        <FormError message={previewError ?? writer.error} />

        {previewBusy && (
          <div className="flex items-center gap-2 text-sm text-[var(--muted)]">
            <Spinner size={14} />
            Vérification des effectifs et des frais…
          </div>
        )}

        {banner && <Banner tone={banner.tone}>{banner.text}</Banner>}

        {/* Bilan regroupé par classe (capacité + frais) */}
        {preview && preview.classroomGroups.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-sm font-semibold">Capacité par classe</h3>
            <div className="overflow-x-auto rounded-xs border border-[var(--border)]">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-hover)]/50 text-[var(--muted)]">
                    <th className="px-3 py-2 font-medium">Classe</th>
                    <th className="px-3 py-2 font-medium">Effectif actuel</th>
                    <th className="px-3 py-2 font-medium">Sélectionnés</th>
                    <th className="px-3 py-2 font-medium">Places restantes après</th>
                    {generateFees && <th className="px-3 py-2 font-medium">Frais prévus</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {preview.classroomGroups.map((group) => (
                    <tr key={group.classroomId}>
                      <td className="px-3 py-2 font-medium">{group.classroomName}</td>
                      <td className="px-3 py-2 tabular-nums text-[var(--muted)]">
                        {group.currentActiveCount}
                        {group.maxStudents !== null ? ` / ${group.maxStudents}` : ' (sans max)'}
                      </td>
                      <td className="px-3 py-2 tabular-nums">{group.requestedCount}</td>
                      <td className="px-3 py-2 tabular-nums">
                        {group.overflowCount > 0 ? (
                          <Badge tone="danger">{group.overflowCount} en trop</Badge>
                        ) : group.remainingAfter === null ? (
                          <Badge tone="neutral">Illimité</Badge>
                        ) : (
                          <Badge tone={group.remainingAfter === 0 ? 'warning' : 'success'}>
                            {group.remainingAfter} restante{group.remainingAfter > 1 ? 's' : ''}
                          </Badge>
                        )}
                      </td>
                      {generateFees && (
                        <td className="px-3 py-2 tabular-nums">
                          {group.fees.length === 0 ? (
                            <span className="text-[var(--muted)]">Aucun tarif configuré</span>
                          ) : (
                            <span>
                              {formatAmount(group.feeTotalPerStudent)} / élève ({formatAmount(group.estimatedTotalFees)} au total)
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Liste des élèves avec possibilité de retirer une ligne */}
        {preview && preview.items.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-sm font-semibold">Détail des élèves ({preview.items.length})</h3>
            <div className="max-h-72 overflow-y-auto rounded-xs border border-[var(--border)]">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[var(--background)]">
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-hover)]/50 text-[var(--muted)]">
                    <th className="px-3 py-2 font-medium">Élève</th>
                    <th className="px-3 py-2 font-medium">Classe cible</th>
                    <th className="px-3 py-2 font-medium">Statut</th>
                    <th className="w-20 px-3 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {preview.items.map((item) => (
                    <tr
                      key={`${item.studentId}-${item.classroomId}`}
                      className={item.outcome === 'REFUSED' ? 'bg-[var(--danger-soft)]/30' : undefined}
                    >
                      <td className="px-3 py-2">
                        <span className="font-medium text-[var(--foreground)]">{item.studentName}</span>
                        {item.matricule && (
                          <span className="ml-2 text-[var(--muted)] tabular-nums">{item.matricule}</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-[var(--muted)]">{item.classroomName}</td>
                      <td className="px-3 py-2">
                        {item.outcome === 'ENROLL' ? (
                          <Badge tone="success">Prêt</Badge>
                        ) : (
                          <span className="inline-flex flex-wrap items-center gap-1.5 text-[var(--danger)]">
                            <Badge tone="danger">Refusé</Badge>
                            <span>{item.message}</span>
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          className={dangerLinkClass}
                          disabled={writer.busy}
                          onClick={() => removeStudent(item.studentId)}
                        >
                          Retirer
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Barre finale : 1 seule action primaire */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
          <button type="button" className={secondaryButtonClass} disabled={writer.busy} onClick={onClose}>
            Fermer
          </button>
          <button
            type="button"
            className={buttonClass}
            disabled={writer.busy || previewBusy || !preview?.counts.canCommit}
            onClick={confirmBulkEnrollment}
          >
            {writer.busy ? <Spinner size={14} /> : <Icon name="check" size={14} />}
            Inscrire {preview?.counts.accepted ?? 0} élève{(preview?.counts.accepted ?? 0) > 1 ? 's' : ''}
          </button>
        </div>
      </div>
    </ReusableDialog>
  )
}

