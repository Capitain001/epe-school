// Étape 2 de l'import élèves : correspondance des colonnes du fichier vers les champs EPE school.
import {
  Badge,
  Banner,
  buttonClass,
  Icon,
  secondaryButtonClass,
  selectClass,
  Spinner,
} from '@epe/ui'
import {
  analyzeColumnMapping,
  STUDENT_IMPORT_FIELDS,
  type ColumnMappingEntry,
  type MappedTarget,
  type StudentImportFieldKey,
} from '../../lib/columnMapping'

const FIELD_LABELS = new Map<StudentImportFieldKey, string>(
  STUDENT_IMPORT_FIELDS.map((field) => [field.key, field.label]),
)

export function ImportMappingStep({
  fileName,
  rawRows,
  mapping,
  busy,
  onChangeTarget,
  onBack,
  onVerify,
}: {
  fileName: string
  rawRows: readonly string[][]
  mapping: readonly ColumnMappingEntry[]
  busy: boolean
  onChangeTarget: (columnIndex: number, target: MappedTarget) => void
  onBack: () => void
  onVerify: () => void
}) {
  const analysis = analyzeColumnMapping(mapping)
  const sampleRows = rawRows.slice(0, 2)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">Vérifier la correspondance des colonnes</h3>
          <p className="text-xs text-[var(--muted)]">
            {fileName} — {rawRows.length} ligne{rawRows.length > 1 ? 's' : ''} prête{rawRows.length > 1 ? 's' : ''} à contrôler
          </p>
        </div>
      </div>

      {analysis.missingRequired.length > 0 && (
        <Banner tone="danger">
          Champ{analysis.missingRequired.length > 1 ? 's' : ''} obligatoire{analysis.missingRequired.length > 1 ? 's' : ''} manquant{analysis.missingRequired.length > 1 ? 's' : ''} :{' '}
          <span className="font-medium">
            {analysis.missingRequired.map((key) => FIELD_LABELS.get(key) ?? key).join(', ')}
          </span>
          . Associez la colonne correspondante ci-dessous.
        </Banner>
      )}

      {analysis.duplicateTargets.length > 0 && (
        <Banner tone="danger">
          Champ{analysis.duplicateTargets.length > 1 ? 's' : ''} associé{analysis.duplicateTargets.length > 1 ? 's' : ''} plusieurs fois :{' '}
          <span className="font-medium">
            {analysis.duplicateTargets.map((key) => FIELD_LABELS.get(key) ?? key).join(', ')}
          </span>
          . Chaque champ ne peut être lié qu’à une seule colonne.
        </Banner>
      )}

      {analysis.unrecognizedHeaders.length > 0 && (
        <Banner tone="warning">
          {analysis.unrecognizedHeaders.length} colonne{analysis.unrecognizedHeaders.length > 1 ? 's' : ''} non reconnue{analysis.unrecognizedHeaders.length > 1 ? 's' : ''} :{' '}
          <span className="font-medium">{analysis.unrecognizedHeaders.join(', ')}</span>. Elles seront ignorées sauf si vous les associez ci-dessous.
        </Banner>
      )}

      <div className="overflow-x-auto rounded-xs border border-[var(--border)]">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--surface-hover)]/50 text-xs text-[var(--muted)]">
              <th className="px-3 py-2 font-medium">Colonne du fichier</th>
              <th className="px-3 py-2 font-medium">Exemples lus</th>
              <th className="w-60 px-3 py-2 font-medium">Champ élève</th>
              <th className="w-28 px-3 py-2 font-medium">Statut</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {mapping.map((entry) => {
              const examples = sampleRows
                .map((row) => row[entry.columnIndex] ?? '')
                .filter((val) => val.length > 0)
              const isIgnored = entry.target === '__ignore__'
              const isDuplicate =
                !isIgnored && analysis.duplicateTargets.includes(entry.target as StudentImportFieldKey)
              const isRequired =
                !isIgnored &&
                STUDENT_IMPORT_FIELDS.some((field) => field.key === entry.target && field.required)

              return (
                <tr key={entry.columnIndex}>
                  <td className="px-3 py-2 font-medium">
                    {entry.sourceHeader || <span className="text-[var(--muted)]">Colonne {entry.columnIndex + 1}</span>}
                  </td>
                  <td className="max-w-xs truncate px-3 py-2 text-xs text-[var(--muted)] tabular-nums">
                    {examples.length > 0 ? examples.join(' · ') : '—'}
                  </td>
                  <td className="px-3 py-2">
                    <select
                      className={`${selectClass} !h-8 text-xs`}
                      aria-label={`Champ pour ${entry.sourceHeader || `colonne ${entry.columnIndex + 1}`}`}
                      value={entry.target}
                      onChange={(e) => onChangeTarget(entry.columnIndex, e.target.value as MappedTarget)}
                    >
                      <option value="__ignore__">Ignorer cette colonne</option>
                      {STUDENT_IMPORT_FIELDS.map((field) => (
                        <option key={field.key} value={field.key}>
                          {field.label}
                          {field.required ? ' *' : ''}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2">
                    {isDuplicate ? (
                      <Badge tone="danger">Doublon</Badge>
                    ) : isIgnored ? (
                      <Badge tone={entry.unrecognized ? 'warning' : 'neutral'}>
                        {entry.unrecognized ? 'Non reconnue' : 'Ignorée'}
                      </Badge>
                    ) : isRequired ? (
                      <Badge tone="accent">Obligatoire</Badge>
                    ) : (
                      <Badge tone="success">Reconnue</Badge>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <button type="button" className={secondaryButtonClass} disabled={busy} onClick={onBack}>
          <Icon name="chevronLeft" size={14} />
          Changer de fichier
        </button>
        <button
          type="button"
          className={buttonClass}
          disabled={busy || !analysis.canProceed || rawRows.length === 0}
          onClick={onVerify}
        >
          {busy ? <Spinner size={14} /> : <Icon name="check" size={14} />}
          Vérifier les {rawRows.length} ligne{rawRows.length > 1 ? 's' : ''}
        </button>
      </div>
    </div>
  )
}
