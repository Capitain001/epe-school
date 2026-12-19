// Export tabulaire CSV côté client (Lot 4.2.c) :
// - UTF-8 avec BOM (\uFEFF) pour ouverture directe dans Excel FR
// - Séparateur « ; », fin de ligne CRLF (\r\n), échappement RFC 4180 des guillemets
// - Anti-injection de formules : préfixe « ' » si la cellule commence par =, +, -, @

const FORMULA_TRIGGER = /^[\t\r\n ]*[=+\-@]/

export type CsvCell = string | number | boolean | null | undefined

/** Protège contre l'injection de formules Excel/Calc et échappe une cellule CSV `;`. */
export function escapeCsvCell(value: CsvCell): string {
  if (value === null || value === undefined) return ''
  let text = String(value)
  if (FORMULA_TRIGGER.test(text)) {
    text = `'${text}`
  }
  if (/[;"\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

/** Construit un contenu CSV complet (BOM UTF-8 + en-têtes + lignes, séparateur `;`, CRLF). */
export function buildCsvContent(
  headers: readonly string[],
  rows: readonly (readonly CsvCell[])[],
): string {
  const lines: string[] = [headers.map(escapeCsvCell).join(';')]
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(';'))
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`
}

/** Déclenche le téléchargement d'un fichier CSV dans le webview/navigateur. */
export function downloadCsv(
  fileName: string,
  headers: readonly string[],
  rows: readonly (readonly CsvCell[])[],
) {
  const safeName = fileName.endsWith('.csv') ? fileName : `${fileName}.csv`
  const content = buildCsvContent(headers, rows)
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = safeName
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
