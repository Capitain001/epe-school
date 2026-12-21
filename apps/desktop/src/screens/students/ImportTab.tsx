// Assistant d'import d'amorçage des élèves : pas-à-pas en 4 étapes (Fichier → Colonnes → Vérification → Terminé).
// Une seule action primaire par étape, aperçu tabulaire réel avant toute écriture, brouillon séparé de l'historique.
import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import {
  Badge,
  Banner,
  buttonClass,
  dangerLinkClass,
  EmptyState,
  FormError,
  Icon,
  linkButtonClass,
  LoadingList,
  OfflineNotice,
  secondaryButtonClass,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { formatIsoDate } from '../../lib/academicCalendar'
import {
  applyColumnMapping,
  buildColumnMapping,
  type ColumnMappingEntry,
  type MappedTarget,
} from '../../lib/columnMapping'
import {
  partitionImportBatches,
  type ImportWizardStep,
  type RowDecision,
} from '../../lib/importWizardState'
import {
  csvTemplateFor,
  IMPORT_KIND_LABEL,
  IMPORT_STATUS_LABEL,
  IMPORT_STATUS_TONE,
  parseRawCsvTable,
  parseSpreadsheetFile,
  type ImportStatus,
  type PeopleImportKind,
} from '../../lib/peopleLot2'
import { dataOf, expectData, useActionRunner, useApiData } from '../../lib/useApiData'
import { ImportExampleDialogButton } from './ImportExampleDialog'
import { ImportMappingStep } from './ImportMappingStep'
import { ImportPreviewStep, type PreviewStudentRow } from './ImportPreviewStep'

type Api = ReturnType<typeof createApi>
type InputMode = 'file' | 'paste'

type PreviewState = {
  id: string
  fileName: string
  rows: PreviewStudentRow[]
}

type AppliedSummary = {
  fileName: string
  appliedCount: number
  createdCount: number
  readmittedCount: number
  skippedCount: number
  preparedClassrooms: { classroomName: string; studentIds: string[] }[]
}

const STEPS: { id: ImportWizardStep; label: string }[] = [
  { id: 'file', label: 'Fichier' },
  { id: 'mapping', label: 'Colonnes' },
  { id: 'preview', label: 'Vérification' },
  { id: 'done', label: 'Terminé' },
]

export function ImportTab({
  api,
  onApplied,
  onEnrollPrepared,
  onOpenUnassigned,
}: {
  api: Api
  onApplied: () => void
  onEnrollPrepared?: (groups: { classroomName: string; studentIds: string[] }[]) => void
  onOpenUnassigned?: () => void
}) {
  const batches = useApiData(() => api.getImportBatchesAction(), [api])
  const writer = useActionRunner()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [step, setStep] = useState<ImportWizardStep>('file')
  const [inputMode, setInputMode] = useState<InputMode>('file')
  const [dragging, setDragging] = useState(false)
  const [fileName, setFileName] = useState('')
  const [fileFormat, setFileFormat] = useState<'CSV' | 'XLSX'>('CSV')
  const [pasteText, setPasteText] = useState('')
  const [rawHeaders, setRawHeaders] = useState<string[]>([])
  const [rawRows, setRawRows] = useState<string[][]>([])
  const [mapping, setMapping] = useState<ColumnMappingEntry[]>([])
  const [preview, setPreview] = useState<PreviewState | null>(null)
  const [decisions, setDecisions] = useState<Record<string, RowDecision>>({})
  const [appliedSummary, setAppliedSummary] = useState<AppliedSummary | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)

  const batchRows = dataOf(batches.result)
  const { orphanStudentDrafts, completedHistory } = useMemo(
    () => partitionImportBatches(batchRows ?? [], preview?.id ?? null),
    [batchRows, preview?.id],
  )

  const currentStepIndex = STEPS.findIndex((s) => s.id === step)

  function downloadTemplate() {
    const content = '\uFEFF' + csvTemplateFor('STUDENTS')
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'modele-eleves.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  function resetWizard() {
    setStep('file')
    setFileName('')
    setFileFormat('CSV')
    setPasteText('')
    setRawHeaders([])
    setRawRows([])
    setMapping([])
    setPreview(null)
    setDecisions({})
    setAppliedSummary(null)
    setLocalError(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function applyLoadedTable(name: string, format: 'CSV' | 'XLSX', headers: string[], rows: string[][]) {
    setFileName(name)
    setFileFormat(format)
    setRawHeaders(headers)
    setRawRows(rows)
    setMapping(buildColumnMapping(headers))
    setDecisions({})
    setAppliedSummary(null)
    setLocalError(null)
  }

  async function loadFile(file: File | undefined) {
    if (!file) return
    setLocalError(null)
    try {
      const parsed = await parseSpreadsheetFile(file)
      if (parsed.headers.length === 0 || parsed.rows.length === 0) {
        setLocalError('Aucune ligne de données détectée dans ce fichier. Vérifiez la ligne d’en-tête et le contenu.')
        return
      }
      applyLoadedTable(file.name, parsed.format, parsed.headers, parsed.rows)
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Impossible de lire ce fichier.')
    }
  }

  async function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    await loadFile(event.target.files?.[0])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function onPasteChange(text: string) {
    setPasteText(text)
    setLocalError(null)
    if (!text.trim()) {
      setRawHeaders([])
      setRawRows([])
      setMapping([])
      return
    }
    const parsed = parseRawCsvTable(text)
    applyLoadedTable('eleves-colles.csv', 'CSV', parsed.headers, parsed.rows)
  }

  function onDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    if (!dragging) setDragging(true)
  }

  function onDragLeave(event: DragEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
  }

  async function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    await loadFile(event.dataTransfer.files?.[0])
  }

  function updateMappingTarget(columnIndex: number, target: MappedTarget) {
    setMapping((prev) =>
      prev.map((entry) => (entry.columnIndex === columnIndex ? { ...entry, target } : entry)),
    )
  }

  function updateDecision(rowNumber: number, patch: Partial<RowDecision>) {
    setDecisions((prev) => ({
      ...prev,
      [String(rowNumber)]: { ...prev[String(rowNumber)], ...patch },
    }))
  }

  async function runVerification() {
    setLocalError(null)
    const mappedRows = applyColumnMapping(rawRows, mapping)
    if (mappedRows.length === 0) {
      setLocalError('Aucune ligne exploitable après association des colonnes.')
      return
    }

    let result: PreviewState | null = null
    const done = await writer.run(async () => {
      const data = expectData(
        await api.previewImportBatchAction({
          kind: 'STUDENTS',
          fileName: fileName.trim() || 'eleves.csv',
          rows: mappedRows,
          replaceBatchId: preview?.id,
        }),
      )
      result = {
        id: data.id,
        fileName: data.fileName,
        rows: (data.rows ?? []) as PreviewStudentRow[],
      }
    }, 'Vérification terminée')

    if (done && result) {
      setPreview(result)
      setDecisions({})
      setStep('preview')
      batches.reload()
    }
  }

  async function confirmImport() {
    if (!preview) return
    let summary: AppliedSummary | null = null
    const done = await writer.run(async () => {
      const data = expectData(
        await api.applyImportBatchAction({
          batchId: preview.id,
          decisions,
        }),
      )
      summary = {
        fileName: preview.fileName,
        appliedCount: data.appliedCount,
        createdCount: data.createdCount,
        readmittedCount: data.readmittedCount,
        skippedCount: data.skippedCount,
        preparedClassrooms: data.preparedClassrooms ?? [],
      }
    }, 'Import appliqué')

    if (done && summary) {
      setPreview(null)
      setAppliedSummary(summary)
      setStep('done')
      batches.reload()
      onApplied()
    }
  }

  async function abandonBatch(batchId: string, resetAfter: boolean) {
    const done = await writer.run(async () => {
      expectData(await api.cancelImportBatchAction({ batchId }))
    }, 'Vérification abandonnée')
    if (done) {
      if (resetAfter) resetWizard()
      batches.reload()
    }
  }

  if (batches.offline) return <OfflineNotice onRetry={batches.reload} />

  const samplePreviewRows = rawRows.slice(0, 5)

  return (
    <div className="space-y-8">
      {/* En-tête de l'assistant : pas-à-pas + aide plein écran + modèle CSV */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
        <ol className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm" aria-label="Étapes de l’import élèves">
          {STEPS.map((item, idx) => {
            const isCurrent = idx === currentStepIndex
            const isDone = idx < currentStepIndex
            return (
              <li
                key={item.id}
                aria-current={isCurrent ? 'step' : undefined}
                className={`inline-flex items-center gap-2 ${
                  isCurrent
                    ? 'font-semibold text-[var(--foreground)]'
                    : isDone
                      ? 'text-[var(--foreground)]'
                      : 'text-[var(--muted)]'
                }`}
              >
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-xs text-xs tabular-nums ${
                    isCurrent
                      ? 'bg-[var(--accent)] font-semibold text-[var(--accent-foreground)]'
                      : isDone
                        ? 'bg-[var(--success-soft)] text-[var(--success)]'
                        : 'border border-[var(--border)] text-[var(--muted)]'
                  }`}
                >
                  {isDone ? <Icon name="check" size={12} /> : idx + 1}
                </span>
                <span>{item.label}</span>
              </li>
            )
          })}
        </ol>

        <div className="flex items-center gap-2">
          <ImportExampleDialogButton onDownloadTemplate={downloadTemplate} />
          <button type="button" className={secondaryButtonClass} onClick={downloadTemplate}>
            <Icon name="book" size={14} />
            Télécharger le modèle
          </button>
        </div>
      </div>

      {/* Brouillon précédent laissé en attente (hors historique) */}
      {orphanStudentDrafts.length > 0 && step === 'file' && (
        <Banner
          tone="warning"
          action={
            <button
              type="button"
              className={dangerLinkClass}
              disabled={writer.busy}
              onClick={() => abandonBatch(orphanStudentDrafts[0]!.id, false)}
            >
              Abandonner
            </button>
          }
        >
          {orphanStudentDrafts.length === 1 ? (
            <>
              Une vérification précédente (<span className="font-medium">{orphanStudentDrafts[0]!.fileName}</span>, du{' '}
              {formatIsoDate(orphanStudentDrafts[0]!.createdAt)}) n’avait pas été confirmée.
            </>
          ) : (
            <>
              {orphanStudentDrafts.length} vérifications précédentes non confirmées sont encore en attente.
            </>
          )}
        </Banner>
      )}

      <FormError message={localError ?? writer.error} />

      {/* Étape 1 : Fichier + aperçu immédiat */}
      {step === 'file' && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">Charger le fichier des élèves</h3>
            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => setInputMode('file')}
                className={
                  inputMode === 'file'
                    ? 'font-medium text-[var(--foreground)] underline underline-offset-4'
                    : linkButtonClass
                }
              >
                Fichier (.csv ou .xlsx)
              </button>
              <span className="text-[var(--border)]">|</span>
              <button
                type="button"
                onClick={() => setInputMode('paste')}
                className={
                  inputMode === 'paste'
                    ? 'font-medium text-[var(--foreground)] underline underline-offset-4'
                    : linkButtonClass
                }
              >
                Coller du texte CSV
              </button>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="hidden"
            onChange={onFileChange}
          />

          {inputMode === 'file' ? (
            rawRows.length > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xs border border-[var(--border)] px-4 py-3 text-sm">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{fileName}</span>
                    <Badge tone="accent">{fileFormat}</Badge>
                  </div>
                  <p className="text-xs text-[var(--muted)] tabular-nums">
                    {rawRows.length} ligne{rawRows.length > 1 ? 's' : ''} · {rawHeaders.length} colonne{rawHeaders.length > 1 ? 's' : ''} lue{rawHeaders.length > 1 ? 's' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    className={secondaryButtonClass}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Changer de fichier
                  </button>
                  <button type="button" className={dangerLinkClass} onClick={resetWizard}>
                    Effacer
                  </button>
                </div>
              </div>
            ) : (
              <div
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileInputRef.current?.click()}
                className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xs border border-dashed px-6 py-10 text-center transition ${
                  dragging
                    ? 'border-[var(--accent)] bg-[var(--accent)]/5'
                    : 'border-[var(--border)] hover:border-[var(--muted)] hover:bg-[var(--surface-hover)]/40'
                }`}
              >
                <Icon name="plus" size={20} className="text-[var(--muted)]" />
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">Glissez un fichier Excel (.xlsx) ou CSV ici, ou cliquez pour parcourir</p>
                  <p className="text-xs text-[var(--muted)]">
                    Aperçu immédiat avant toute écriture · 500 élèves maximum par lot
                  </p>
                </div>
              </div>
            )
          ) : (
            <div className="space-y-2">
              <textarea
                className="min-h-36 w-full rounded-xs border border-[var(--border)] bg-[var(--background)] p-3 font-mono text-xs outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                placeholder={csvTemplateFor('STUDENTS')}
                value={pasteText}
                onChange={(e) => onPasteChange(e.target.value)}
              />
              <div className="flex items-center justify-between text-xs text-[var(--muted)]">
                <span className="tabular-nums">
                  {rawRows.length > 0
                    ? `${rawRows.length} ligne${rawRows.length > 1 ? 's' : ''} détectée${rawRows.length > 1 ? 's' : ''}`
                    : 'Collez l’en-tête puis les lignes élèves'}
                </span>
                {pasteText && (
                  <button type="button" className={dangerLinkClass} onClick={resetWizard}>
                    Vider
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Aperçu immédiat des lignes brutes dès que le fichier est chargé */}
          {rawRows.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[var(--muted)]">
                <span className="font-medium text-[var(--foreground)]">
                  Aperçu du fichier ({samplePreviewRows.length} première{samplePreviewRows.length > 1 ? 's' : ''} ligne{samplePreviewRows.length > 1 ? 's' : ''} sur {rawRows.length})
                </span>
              </div>
              <div className="overflow-x-auto rounded-xs border border-[var(--border)]">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--surface-hover)]/50 text-[var(--muted)]">
                      <th className="w-10 px-3 py-2 font-medium">#</th>
                      {rawHeaders.map((header, i) => (
                        <th key={i} className="whitespace-nowrap px-3 py-2 font-medium">
                          {header || `Colonne ${i + 1}`}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {samplePreviewRows.map((cells, rowIdx) => (
                      <tr key={rowIdx}>
                        <td className="px-3 py-2 tabular-nums text-[var(--muted)]">{rowIdx + 1}</td>
                        {rawHeaders.map((_, colIdx) => (
                          <td key={colIdx} className="whitespace-nowrap px-3 py-2 tabular-nums">
                            {cells[colIdx] || <span className="text-[var(--muted)]">—</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end pt-1">
            <button
              type="button"
              className={buttonClass}
              disabled={rawRows.length === 0}
              onClick={() => setStep('mapping')}
            >
              Continuer vers les colonnes
              <Icon name="arrowRight" size={14} />
            </button>
          </div>
        </section>
      )}

      {/* Étape 2 : Correspondance des colonnes */}
      {step === 'mapping' && (
        <ImportMappingStep
          fileName={fileName}
          rawRows={rawRows}
          mapping={mapping}
          busy={writer.busy}
          onChangeTarget={updateMappingTarget}
          onBack={() => setStep('file')}
          onVerify={runVerification}
        />
      )}

      {/* Étape 3 : Aperçu vérifié + décisions */}
      {step === 'preview' && preview && (
        <ImportPreviewStep
          fileName={preview.fileName}
          rows={preview.rows}
          decisions={decisions}
          busy={writer.busy}
          onDecisionChange={updateDecision}
          onBackToMapping={() => setStep('mapping')}
          onCancelDraft={() => abandonBatch(preview.id, true)}
          onConfirm={confirmImport}
        />
      )}

      {/* Étape 4 : Résultat de l'import */}
      {step === 'done' && appliedSummary && (
        <section className="space-y-5">
          <Banner tone="success">
            <span className="font-medium">{appliedSummary.fileName}</span> —{' '}
            {appliedSummary.createdCount} élève{appliedSummary.createdCount > 1 ? 's créés' : ' créé'}
            {appliedSummary.readmittedCount > 0
              ? `, ${appliedSummary.readmittedCount} réadmis`
              : ''}
            {appliedSummary.skippedCount > 0
              ? `, ${appliedSummary.skippedCount} ligne${appliedSummary.skippedCount > 1 ? 's ignorées' : ' ignorée'}`
              : ''}
            . Les dossiers sont disponibles dans « Sans classe ».
          </Banner>

          {appliedSummary.preparedClassrooms.length > 0 && (
            <div className="space-y-2 rounded-xs border border-[var(--border)] px-4 py-3 text-sm">
              <p className="font-medium">Classes repérées dans le fichier (inscription à faire séparément)</p>
              <div className="flex flex-wrap gap-2">
                {appliedSummary.preparedClassrooms.map((group) => (
                  <Badge key={group.classroomName} tone="accent">
                    {group.classroomName} · {group.studentIds.length} élève{group.studentIds.length > 1 ? 's' : ''}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className={secondaryButtonClass} onClick={resetWizard}>
                Nouvel import
              </button>
              {appliedSummary.preparedClassrooms.length > 0 && onEnrollPrepared && onOpenUnassigned && (
                <button type="button" className={secondaryButtonClass} onClick={onOpenUnassigned}>
                  Voir « Sans classe »
                </button>
              )}
            </div>
            {appliedSummary.preparedClassrooms.length > 0 && onEnrollPrepared ? (
              <button
                type="button"
                className={buttonClass}
                onClick={() => onEnrollPrepared(appliedSummary.preparedClassrooms)}
              >
                Inscrire par classe
                <Icon name="arrowRight" size={14} />
              </button>
            ) : (
              onOpenUnassigned && (
                <button type="button" className={buttonClass} onClick={onOpenUnassigned}>
                  Voir les élèves sans classe
                  <Icon name="arrowRight" size={14} />
                </button>
              )
            )}
          </div>
        </section>
      )}

      {/* Historique des imports terminés uniquement (APPLIED / CANCELED) */}
      <section className="space-y-3 border-t border-[var(--border)] pt-6">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          Historique des imports {batchRows && <Badge>{completedHistory.length}</Badge>}
        </h3>
        {!batchRows ? (
          <LoadingList rows={3} />
        ) : completedHistory.length === 0 ? (
          <EmptyState
            icon="book"
            title="Aucun import terminé"
            hint="Les lots appliqués ou annulés apparaissent ici pour garder une trace."
          />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-[var(--muted)]">
                <th className="py-2 font-medium">Fichier</th>
                <th className="font-medium">Type</th>
                <th className="font-medium">Lignes</th>
                <th className="font-medium">Statut</th>
                <th className="font-medium">Date</th>
              </tr>
            </thead>
            <tbody>
              {completedHistory.map((batch) => (
                <tr key={batch.id} className="border-t border-[var(--border)]">
                  <td className="py-2 font-medium">{batch.fileName}</td>
                  <td className="text-[var(--muted)]">
                    {IMPORT_KIND_LABEL[batch.kind as PeopleImportKind] ?? batch.kind}
                  </td>
                  <td className="tabular-nums text-[var(--muted)]">
                    {batch.validRows}/{batch.totalRows}
                    {batch.errorRows > 0 ? ` (${batch.errorRows} err.)` : ''}
                  </td>
                  <td>
                    <Badge tone={IMPORT_STATUS_TONE[batch.status as ImportStatus]}>
                      {IMPORT_STATUS_LABEL[batch.status as ImportStatus]}
                    </Badge>
                  </td>
                  <td className="tabular-nums text-[var(--muted)]">{formatIsoDate(batch.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
