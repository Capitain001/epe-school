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
  Spinner,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { formatIsoDate } from '../../lib/academicCalendar'
import { downloadCsv } from '../../lib/exportTable'
import {
  csvTemplateFor,
  IMPORT_KIND_LABEL,
  IMPORT_STATUS_LABEL,
  IMPORT_STATUS_TONE,
  parseCsvToRows,
  type ImportStatus,
  type PeopleImportKind,
} from '../../lib/peopleLot2'
import { dataOf, expectData, useActionRunner, useApiData } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>
type InputMode = 'file' | 'paste'

type PreviewResult = {
  id: string
  fileName: string
  totalRows: number
  validRows: number
  errorRows: number
  errors: { rowNumber: number; errors: { field: string; message: string }[] }[]
}

const EXPECTED_COLUMNS: Record<PeopleImportKind, { label: string; required?: boolean }[]> = {
  STUDENTS: [
    { label: 'Nom', required: true },
    { label: 'Prénom', required: true },
    { label: 'Sexe (M/F)' },
    { label: 'Date de naissance (AAAA-MM-JJ)' },
    { label: 'Lieu de naissance' },
  ],
  TEACHERS: [
    { label: 'Nom', required: true },
    { label: 'Prénom', required: true },
    { label: 'Date d’embauche (AAAA-MM-JJ)' },
    { label: 'Contrat (PERMANENT / CONTRACT / VACATAIRE)' },
  ],
  GUARDIANS: [
    { label: 'Nom', required: true },
    { label: 'Prénom', required: true },
    { label: 'Profession' },
  ],
}

const FIELD_LABEL: Record<string, string> = {
  firstName: 'Prénom',
  lastName: 'Nom',
  sex: 'Sexe',
  dateOfBirth: 'Date de naissance',
  birthPlace: 'Lieu de naissance',
  hireDate: 'Date d’embauche',
  employmentType: 'Type de contrat',
  occupation: 'Profession',
}

const IMPORT_KINDS = Object.keys(IMPORT_KIND_LABEL) as PeopleImportKind[]

/** Import CSV en deux temps : vérification (aperçu + erreurs), puis application atomique ou annulation. */
export function ImportTab({ api, onApplied }: { api: Api; onApplied: () => void }) {
  const batches = useApiData(() => api.getImportBatchesAction(), [api])
  const writer = useActionRunner()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [kind, setKind] = useState<PeopleImportKind>('STUDENTS')
  const [inputMode, setInputMode] = useState<InputMode>('file')
  const [dragging, setDragging] = useState(false)
  const [fileName, setFileName] = useState('')
  const [csvText, setCsvText] = useState('')
  const [preview, setPreview] = useState<PreviewResult | null>(null)
  const [parseError, setParseError] = useState<string | null>(null)

  const batchRows = dataOf(batches.result)
  const detectedRows = useMemo(() => (csvText.trim() ? parseCsvToRows(csvText).length : 0), [csvText])

  function resetInput() {
    setFileName('')
    setCsvText('')
    setPreview(null)
    setParseError(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function selectKind(next: PeopleImportKind) {
    setKind(next)
    setPreview(null)
    setParseError(null)
  }

  function downloadTemplate() {
    const content = '\uFEFF' + csvTemplateFor(kind)
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `modele-${kind.toLowerCase()}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function loadFile(file: File | undefined) {
    if (!file) return
    setFileName(file.name)
    setCsvText(await file.text())
    setPreview(null)
    setParseError(null)
  }

  async function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    await loadFile(event.target.files?.[0])
    if (fileInputRef.current) fileInputRef.current.value = ''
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

  async function runDryRun() {
    setParseError(null)
    const rows = parseCsvToRows(csvText)
    if (rows.length === 0) {
      setParseError('Aucune ligne détectée : vérifiez la ligne d’en-tête et le séparateur (; ou ,).')
      return
    }
    let result: PreviewResult | null = null
    const done = await writer.run(async () => {
      const data = expectData(
        await api.previewImportBatchAction({
          kind,
          fileName: fileName.trim() || `${kind.toLowerCase()}.csv`,
          rows,
        }),
      )
      result = data
    }, 'Vérification terminée')
    if (done && result) {
      setPreview(result)
      batches.reload()
    }
  }

  async function confirmBatch(batchId: string) {
    const done = await writer.run(async () => {
      expectData(await api.applyImportBatchAction({ batchId }))
    }, 'Import appliqué')
    if (done) {
      resetInput()
      batches.reload()
      onApplied()
    }
  }

  async function cancelBatch(batchId: string) {
    const done = await writer.run(async () => {
      expectData(await api.cancelImportBatchAction({ batchId }))
    }, 'Lot annulé')
    if (done) {
      if (preview?.id === batchId) setPreview(null)
      batches.reload()
    }
  }

  if (batches.offline) return <OfflineNotice onRetry={batches.reload} />

  const columns = EXPECTED_COLUMNS[kind]

  return (
    <div className="space-y-8">
      {/* Étape 1 : Type de données & modèle attendu */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-semibold text-[var(--accent-foreground)]">
              1
            </span>
            <h3 className="text-sm font-semibold">Choisir le type de données</h3>
          </div>
          <button type="button" className={secondaryButtonClass} onClick={downloadTemplate}>
            <Icon name="book" size={14} />
            Télécharger le modèle ({IMPORT_KIND_LABEL[kind]})
          </button>
        </div>

        <div className="inline-flex rounded-xs border border-[var(--border)] p-0.5" role="radiogroup" aria-label="Type d’import">
          {IMPORT_KINDS.map((value) => {
            const active = kind === value
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => selectKind(value)}
                className={`rounded-xs px-3.5 py-1.5 text-sm transition ${
                  active
                    ? 'bg-[var(--accent)] font-medium text-[var(--accent-foreground)]'
                    : 'text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]'
                }`}
              >
                {IMPORT_KIND_LABEL[value]}
              </button>
            )
          })}
        </div>

        <div className=" px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[var(--muted)]">Colonnes attendues :</span>
            {columns.map((col) => (
              <span
                key={col.label}
                className={`rounded-xs border px-1.5 py-0.5 ${
                  col.required
                    ? 'border-[var(--accent)]/40 bg-[var(--background)] font-medium text-[var(--foreground)]'
                    : 'border-[var(--border)] text-[var(--muted)]'
                }`}
              >
                {col.label}
                {col.required ? ' *' : ''}
              </span>
            ))}
          </div>
          <p className="mt-1.5 text-[var(--muted)]">
            Séparateur <code className="font-mono">;</code> ou <code className="font-mono">,</code> · En-têtes en français ou en anglais acceptés · <span className="font-medium text-[var(--foreground)]">*</span> obligatoire.
          </p>
        </div>
      </section>

      {/* Étape 2 : Charger le fichier ou coller du CSV */}
      <section className="space-y-3 border-t border-[var(--border)] pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-semibold text-[var(--accent-foreground)]">
              2
            </span>
            <h3 className="text-sm font-semibold">Fournir le CSV</h3>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => setInputMode('file')}
              className={inputMode === 'file' ? 'font-medium text-[var(--foreground)] underline underline-offset-4' : linkButtonClass}
            >
              Importer un fichier
            </button>
            <span className="text-[var(--border)]">|</span>
            <button
              type="button"
              onClick={() => setInputMode('paste')}
              className={inputMode === 'paste' ? 'font-medium text-[var(--foreground)] underline underline-offset-4' : linkButtonClass}
            >
              Coller / éditer le texte
            </button>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={onFileChange}
        />

        {inputMode === 'file' ? (
          csvText ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xs border border-[var(--border)] px-4 py-3 text-sm">
              <div className="min-w-0 space-y-0.5">
                <p className="truncate font-medium">{fileName || 'Contenu collé'}</p>
                <p className="text-xs text-[var(--muted)]">
                  {detectedRows > 0
                    ? `${detectedRows} ligne${detectedRows > 1 ? 's' : ''} détectée${detectedRows > 1 ? 's' : ''}`
                    : 'Aucune ligne de données détectée'}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button type="button" className={linkButtonClass} onClick={() => setInputMode('paste')}>
                  Voir le contenu
                </button>
                <button type="button" className={secondaryButtonClass} onClick={() => fileInputRef.current?.click()}>
                  Changer de fichier
                </button>
                <button type="button" className={dangerLinkClass} onClick={resetInput}>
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
              className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xs border border-dashed px-6 py-8 text-center transition ${
                dragging
                  ? 'border-[var(--accent)] bg-[var(--accent)]/5'
                  : 'border-[var(--border)] hover:border-[var(--muted)] hover:bg-[var(--surface-hover)]/40'
              }`}
            >
              <Icon name="plus" size={20} className="text-[var(--muted)]" />
              <div className="space-y-0.5">
                <p className="text-sm font-medium">Glissez un fichier CSV ici ou cliquez pour parcourir</p>
                <p className="text-xs text-[var(--muted)]">Format .csv (UTF-8) — aucune donnée n’est enregistrée avant votre confirmation</p>
              </div>
            </div>
          )
        ) : (
          <div className="space-y-1.5">
            <textarea
              className="min-h-36 w-full rounded-xs border border-[var(--border)] bg-[var(--background)] p-3 font-mono text-xs outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              placeholder={csvTemplateFor(kind)}
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value)
                setPreview(null)
                setParseError(null)
              }}
            />
            <div className="flex items-center justify-between text-xs text-[var(--muted)]">
              <span>
                {detectedRows > 0
                  ? `${detectedRows} ligne${detectedRows > 1 ? 's' : ''} prête${detectedRows > 1 ? 's' : ''} à vérifier`
                  : 'Collez l’en-tête puis les lignes de données'}
              </span>
              {csvText && (
                <button type="button" className={dangerLinkClass} onClick={resetInput}>
                  Vider
                </button>
              )}
            </div>
          </div>
        )}

        <FormError message={parseError ?? writer.error} />

        <div className="flex items-center justify-end gap-3">
          {csvText && !preview && (
            <button type="button" className={secondaryButtonClass} disabled={writer.busy} onClick={resetInput}>
              Réinitialiser
            </button>
          )}
          <button type="button" className={buttonClass} disabled={writer.busy || !csvText.trim()} onClick={runDryRun}>
            {writer.busy ? <Spinner size={14} /> : <Icon name="check" />}
            Vérifier les données
          </button>
        </div>
      </section>

      {/* Étape 3 : Résultat de la vérification */}
      {preview && (
        <section className="space-y-4 border-t border-[var(--border)] pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-semibold text-[var(--accent-foreground)]">
                3
              </span>
              <h3 className="text-sm font-semibold">Résultat de la vérification</h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {preview.errors.length > 0 && (
                <button
                  type="button"
                  className={secondaryButtonClass}
                  onClick={() =>
                    downloadCsv(
                      `erreurs-${preview.fileName}`,
                      ['Ligne', 'Champ', 'Motif'],
                      preview.errors.flatMap((row) =>
                        row.errors.map((err) => [row.rowNumber, FIELD_LABEL[err.field] ?? err.field, err.message]),
                      ),
                    )
                  }
                >
                  Exporter les erreurs (CSV)
                </button>
              )}
              <button
                type="button"
                className={secondaryButtonClass}
                disabled={writer.busy}
                onClick={() => cancelBatch(preview.id)}
              >
                Annuler ce lot
              </button>
              <button
                type="button"
                className={buttonClass}
                disabled={writer.busy || preview.validRows === 0}
                onClick={() => confirmBatch(preview.id)}
              >
                {writer.busy ? <Spinner size={14} /> : <Icon name="plus" />}
                Confirmer l’import ({preview.validRows})
              </button>
            </div>
          </div>

          <Banner tone={preview.errorRows > 0 ? 'warning' : 'success'}>
            <span className="font-medium">{preview.fileName}</span> —{' '}
            <span className="font-medium">{preview.validRows}</span> valide{preview.validRows > 1 ? 's' : ''},{' '}
            <span className="font-medium">{preview.errorRows}</span> en erreur sur {preview.totalRows} ligne{preview.totalRows > 1 ? 's' : ''}.
            {preview.validRows === 0 && ' Vérifiez que le type d’import choisi correspond bien aux colonnes du fichier.'}
          </Banner>

          {preview.errors.length > 0 && (
            <div className="max-h-72 overflow-y-auto rounded-xs border border-[var(--border)]">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-[var(--background)]">
                  <tr className="border-b border-[var(--border)] text-left text-xs text-[var(--muted)]">
                    <th className="w-20 px-3 py-2 font-medium">Ligne</th>
                    <th className="px-3 py-2 font-medium">Erreurs détectées</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {preview.errors.map((row) => (
                    <tr key={row.rowNumber}>
                      <td className="px-3 py-2 tabular-nums text-[var(--muted)]">#{row.rowNumber}</td>
                      <td className="px-3 py-2 text-[var(--danger)]">
                        {row.errors.map((err) => `${FIELD_LABEL[err.field] ?? err.field} : ${err.message}`).join(' · ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Historique */}
      <section className="space-y-3 border-t border-[var(--border)] pt-6">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          Historique des imports {batchRows && <Badge>{batchRows.length}</Badge>}
        </h3>
        {!batchRows ? (
          <LoadingList rows={3} />
        ) : batchRows.length === 0 ? (
          <EmptyState icon="book" title="Aucun import" hint="Importez un fichier CSV pour créer plusieurs élèves, enseignants ou tuteurs en une fois." />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[var(--muted)]">
                <th className="py-2 font-normal">Fichier</th>
                <th className="font-normal">Type</th>
                <th className="font-normal">Lignes</th>
                <th className="font-normal">Statut</th>
                <th className="font-normal">Date</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {batchRows.map((batch) => (
                <tr key={batch.id} className="border-t border-[var(--border)]">
                  <td className="py-2 font-medium">{batch.fileName}</td>
                  <td>{IMPORT_KIND_LABEL[batch.kind as PeopleImportKind] ?? batch.kind}</td>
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
                  <td className="text-right">
                    {batch.status === 'PREVIEW' && (
                      <span className="inline-flex items-center gap-3">
                        {batch.validRows > 0 && (
                          <button type="button" className={linkButtonClass} disabled={writer.busy} onClick={() => confirmBatch(batch.id)}>
                            Appliquer
                          </button>
                        )}
                        <button type="button" className={dangerLinkClass} disabled={writer.busy} onClick={() => cancelBatch(batch.id)}>
                          Annuler
                        </button>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
