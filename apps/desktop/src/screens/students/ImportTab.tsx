import { useState, type ChangeEvent } from 'react'
import {
  Badge,
  Banner,
  buttonClass,
  dangerLinkClass,
  EmptyState,
  Field,
  FormError,
  Icon,
  inputClass,
  linkButtonClass,
  LoadingList,
  OfflineNotice,
  secondaryButtonClass,
  selectClass,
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

type PreviewResult = {
  id: string
  fileName: string
  totalRows: number
  validRows: number
  errorRows: number
  errors: { rowNumber: number; errors: { field: string; message: string }[] }[]
}

/** Import CSV en deux temps : dry-run (aperçu + erreurs), puis application atomique ou annulation. */
export function ImportTab({ api, onApplied }: { api: Api; onApplied: () => void }) {
  const batches = useApiData(() => api.getImportBatchesAction(), [api])
  const writer = useActionRunner()

  const [kind, setKind] = useState<PeopleImportKind>('STUDENTS')
  const [fileName, setFileName] = useState('')
  const [csvText, setCsvText] = useState('')
  const [preview, setPreview] = useState<PreviewResult | null>(null)
  const [parseError, setParseError] = useState<string | null>(null)

  const batchRows = dataOf(batches.result)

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

  async function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    setCsvText(await file.text())
    setPreview(null)
    setParseError(null)
  }

  async function runDryRun() {
    setParseError(null)
    const rows = parseCsvToRows(csvText)
    if (rows.length === 0) {
      setParseError('Aucune ligne détectée : vérifiez l’en-tête et le séparateur (; ou ,).')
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
    }, 'Analyse terminée')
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
      setPreview(null)
      setCsvText('')
      setFileName('')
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

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-48">
            <Field label="Type d’import">
              <select
                className={selectClass}
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value as PeopleImportKind)
                  setPreview(null)
                }}
              >
                {Object.entries(IMPORT_KIND_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="w-64">
            <Field label="Fichier CSV">
              <input className={`${inputClass} py-1.5`} type="file" accept=".csv,text/csv" onChange={onFileChange} />
            </Field>
          </div>
          <button type="button" className={secondaryButtonClass} onClick={downloadTemplate}>
            Télécharger le modèle
          </button>
        </div>

        <Field label="Ou coller le contenu CSV (séparateur ; ou ,)">
          <textarea
            className="min-h-28 w-full rounded-xs border border-[var(--border)] bg-[var(--background)] p-3 font-mono text-xs outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            placeholder={csvTemplateFor(kind)}
            value={csvText}
            onChange={(e) => {
              setCsvText(e.target.value)
              setPreview(null)
              setParseError(null)
            }}
          />
        </Field>

        <FormError message={parseError ?? writer.error} />

        <div className="flex items-center gap-3">
          <button type="button" className={buttonClass} disabled={writer.busy || !csvText.trim()} onClick={runDryRun}>
            {writer.busy ? <Spinner size={14} /> : <Icon name="check" />}
            Analyser (dry-run)
          </button>
        </div>
      </section>

      {preview && (
        <section className="space-y-4 border-t border-[var(--border)] pt-6">
          <Banner tone={preview.errorRows > 0 ? 'warning' : 'success'}>
            <span className="font-medium">{preview.fileName}</span> : {preview.validRows} ligne{preview.validRows > 1 ? 's' : ''} valide{preview.validRows > 1 ? 's' : ''}, {preview.errorRows} en erreur sur {preview.totalRows}.
          </Banner>

          {preview.errors.length > 0 && (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[var(--muted)]">
                  <th className="w-24 py-2 font-normal">Ligne</th>
                  <th className="font-normal">Erreurs détectées</th>
                </tr>
              </thead>
              <tbody>
                {preview.errors.map((row) => (
                  <tr key={row.rowNumber} className="border-t border-[var(--border)]">
                    <td className="py-2 tabular-nums">#{row.rowNumber}</td>
                    <td className="text-[var(--danger)]">
                      {row.errors.map((err) => `${err.field} : ${err.message}`).join(' · ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              className={buttonClass}
              disabled={writer.busy || preview.validRows === 0}
              onClick={() => confirmBatch(preview.id)}
            >
              {writer.busy ? <Spinner size={14} /> : <Icon name="plus" />}
              Confirmer l’import ({preview.validRows})
            </button>
            <button
              type="button"
              className={secondaryButtonClass}
              disabled={writer.busy}
              onClick={() => cancelBatch(preview.id)}
            >
              Annuler ce lot
            </button>
            {preview.errors.length > 0 && (
              <button
                type="button"
                className={secondaryButtonClass}
                onClick={() =>
                  downloadCsv(
                    `erreurs-${preview.fileName}`,
                    ['Ligne', 'Champ', 'Motif'],
                    preview.errors.flatMap((row) =>
                      row.errors.map((err) => [row.rowNumber, err.field, err.message]),
                    ),
                  )
                }
              >
                Télécharger les erreurs (CSV)
              </button>
            )}
          </div>
        </section>
      )}

      <section className="space-y-3 border-t border-[var(--border)] pt-6">
        <h3 className="text-sm font-semibold">Historique des lots</h3>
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
