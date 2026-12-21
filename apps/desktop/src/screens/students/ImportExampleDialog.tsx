// Dialogue plein écran « Exemple de fichier d'import » basé sur le modèle CSV téléchargeable.
// Une seule source de vérité : `csvTemplateFor('STUDENTS')` alimente le tableau et le téléchargement.
import { useMemo, useRef, useState } from 'react'
import { Badge, Icon, ReusableDialog, secondaryButtonClass } from '@epe/ui'
import { buildImportExampleTable } from '../../lib/importExampleTable'
import { csvTemplateFor } from '../../lib/peopleLot2'

const triggerClass =
  'inline-flex h-7 w-7 items-center justify-center rounded-xs text-[var(--muted)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

export function ImportExampleDialogButton({ onDownloadTemplate }: { onDownloadTemplate: () => void }) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const example = useMemo(() => buildImportExampleTable(csvTemplateFor('STUDENTS')), [])

  function close() {
    setOpen(false)
    triggerRef.current?.focus()
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={triggerClass}
        aria-label="Voir un exemple de fichier"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Icon name="info" size={15} />
      </button>

      <ReusableDialog open={open} title="Exemple de fichier d’import élèves" onClose={close}>
        <div className="mx-auto max-w-5xl space-y-8 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
              Formats acceptés : <span className="font-medium text-[var(--foreground)]">CSV (UTF-8, séparateur ; ou ,)</span> et{' '}
              <span className="font-medium text-[var(--foreground)]">Excel (.xlsx)</span>. Les en-têtes en français ou en anglais
              sont reconnus et vérifiés avant toute écriture.
            </p>
            <button type="button" className={secondaryButtonClass} onClick={onDownloadTemplate}>
              <Icon name="book" size={14} />
              Télécharger le modèle CSV
            </button>
          </div>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Exemple type ({example.rows.length} lignes)</h3>
              <span className="text-xs text-[var(--muted)]">
                Les colonnes marquées <Badge tone="accent">Obligatoire</Badge> doivent être renseignées sur chaque ligne.
              </span>
            </div>

            <div className="overflow-x-auto rounded-xs border border-[var(--border)]">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-hover)]/50">
                    {example.columns.map((col) => (
                      <th key={col.header} className="whitespace-nowrap px-3 py-2.5 font-medium">
                        <span className="inline-flex items-center gap-1.5">
                          {col.header}
                          {col.required && <Badge tone="accent">Obligatoire</Badge>}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {example.rows.map((cells, rowIndex) => (
                    <tr key={rowIndex}>
                      {cells.map((cell, colIndex) => (
                        <td key={colIndex} className="whitespace-nowrap px-3 py-2 text-[var(--foreground)] tabular-nums">
                          {cell || <span className="text-[var(--muted)]">—</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="grid gap-6 border-t border-[var(--border)] pt-6 text-sm sm:grid-cols-3">
            <div className="space-y-1.5">
              <h4 className="font-semibold">Matricule et identifiant</h4>
              <p className="text-[var(--muted)] leading-relaxed">
                Si un matricule est fourni, il est conservé tel quel. Sinon, l’école en génère un automatiquement. L’identifiant national est facultatif et unique lorsqu’il est rempli.
              </p>
            </div>
            <div className="space-y-1.5">
              <h4 className="font-semibold">Doublons et anciens élèves</h4>
              <p className="text-[var(--muted)] leading-relaxed">
                Un élève actif déjà présent est bloqué. Un ancien élève sorti peut être réadmis sur votre choix. En cas d’homonyme sans date de naissance, vous tranchez ligne par ligne.
              </p>
            </div>
            <div className="space-y-1.5">
              <h4 className="font-semibold">Classe et tuteur</h4>
              <p className="text-[var(--muted)] leading-relaxed">
                L’import crée des fiches « Sans classe » (la colonne Classe prépare l’inscription en lot). Un téléphone de tuteur est requis dès qu’un tuteur est renseigné ; les fratries partagent le même tuteur.
              </p>
            </div>
          </section>
        </div>
      </ReusableDialog>
    </>
  )
}
