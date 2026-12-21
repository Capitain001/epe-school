// Lecteur léger de fichiers Excel (.xlsx) sans dépendance externe.
// Lit l'archive ZIP via Web `DecompressionStream('deflate-raw')` (natif WebView2/Chromium/Bun)
// et extrait la première feuille en `{ headers, rows }`.

export type RawTable = {
  headers: string[]
  rows: string[][]
}

type ZipEntry = {
  name: string
  compressionMethod: number
  compressedSize: number
  localHeaderOffset: number
}

function readUint16LE(view: DataView, offset: number): number {
  return view.getUint16(offset, true)
}

function readUint32LE(view: DataView, offset: number): number {
  return view.getUint32(offset, true)
}

function findEndOfCentralDirectory(bytes: Uint8Array, view: DataView): number {
  const minOffset = Math.max(0, bytes.length - 65557)
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (readUint32LE(view, i) === 0x06054b50) return i
  }
  return -1
}

function parseZipEntries(bytes: Uint8Array): Map<string, ZipEntry> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const eocdOffset = findEndOfCentralDirectory(bytes, view)
  if (eocdOffset < 0) {
    throw new Error('Fichier Excel invalide ou corrompu (archive .xlsx introuvable).')
  }

  const entryCount = readUint16LE(view, eocdOffset + 10)
  const centralDirOffset = readUint32LE(view, eocdOffset + 16)
  const decoder = new TextDecoder('utf-8')
  const entries = new Map<string, ZipEntry>()

  let offset = centralDirOffset
  for (let i = 0; i < entryCount; i++) {
    if (offset + 46 > bytes.length || readUint32LE(view, offset) !== 0x02014b50) break
    const compressionMethod = readUint16LE(view, offset + 10)
    const compressedSize = readUint32LE(view, offset + 20)
    const nameLen = readUint16LE(view, offset + 28)
    const extraLen = readUint16LE(view, offset + 30)
    const commentLen = readUint16LE(view, offset + 32)
    const localHeaderOffset = readUint32LE(view, offset + 42)
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLen))

    entries.set(name, { name, compressionMethod, compressedSize, localHeaderOffset })
    offset += 46 + nameLen + extraLen + commentLen
  }
  return entries
}

async function readZipEntryText(bytes: Uint8Array, entry: ZipEntry): Promise<string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const local = entry.localHeaderOffset
  if (local + 30 > bytes.length || readUint32LE(view, local) !== 0x04034b50) {
    throw new Error(`Entrée ZIP illisible : ${entry.name}`)
  }
  const nameLen = readUint16LE(view, local + 26)
  const extraLen = readUint16LE(view, local + 28)
  const dataStart = local + 30 + nameLen + extraLen
  const compressed = bytes.subarray(dataStart, dataStart + entry.compressedSize)

  if (entry.compressionMethod === 0) {
    return new TextDecoder('utf-8').decode(compressed)
  }
  if (entry.compressionMethod === 8) {
    const stream = new Blob([compressed as unknown as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
    return new Response(stream).text()
  }
  throw new Error(`Méthode de compression Excel non prise en charge (${entry.compressionMethod}).`)
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&amp;/g, '&')
}

function parseSharedStrings(xml: string): string[] {
  const strings: string[] = []
  const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g
  let siMatch: RegExpExecArray | null
  while ((siMatch = siRegex.exec(xml)) !== null) {
    const body = siMatch[1] ?? ''
    const tRegex = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g
    let value = ''
    let tMatch: RegExpExecArray | null
    while ((tMatch = tRegex.exec(body)) !== null) {
      value += decodeXmlEntities(tMatch[1] ?? '')
    }
    strings.push(value)
  }
  return strings
}

/** Convertit une référence colonne Excel (« A » → 0, « B » → 1, « AA » → 26). */
function columnLettersToIndex(letters: string): number {
  let index = 0
  for (let i = 0; i < letters.length; i++) {
    index = index * 26 + (letters.charCodeAt(i) - 64)
  }
  return index - 1
}

function parseDateStyleIndices(stylesXml: string): Set<number> {
  const dateStyleIndices = new Set<number>()
  const customDateFmtIds = new Set<number>()

  const numFmtRegex = /<numFmt\b[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"[^>]*\/?>/g
  let nfMatch: RegExpExecArray | null
  while ((nfMatch = numFmtRegex.exec(stylesXml)) !== null) {
    const id = Number(nfMatch[1])
    const code = (nfMatch[2] ?? '').toLowerCase()
    if (/[dy]/.test(code) && !/\[h\]/.test(code)) customDateFmtIds.add(id)
  }

  const cellXfsMatch = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(stylesXml)
  if (!cellXfsMatch) return dateStyleIndices

  const xfRegex = /<xf\b([^>]*)\/?>/g
  let idx = 0
  let xfMatch: RegExpExecArray | null
  while ((xfMatch = xfRegex.exec(cellXfsMatch[1] ?? '')) !== null) {
    const attrs = xfMatch[1] ?? ''
    const fmtMatch = /numFmtId="(\d+)"/.exec(attrs)
    const fmtId = fmtMatch ? Number(fmtMatch[1]) : -1
    // Formats date standard Excel (14..22) ou format personnalisé contenant jour/année
    if ((fmtId >= 14 && fmtId <= 22) || customDateFmtIds.has(fmtId)) {
      dateStyleIndices.add(idx)
    }
    idx++
  }
  return dateStyleIndices
}

function excelSerialToIsoDate(serial: number): string {
  // Jour 1 Excel = 1900-01-01 (avec le décalage historique du 29/02/1900 = -2 jours depuis 1899-12-30)
  const utcMs = Date.UTC(1899, 11, 30) + Math.round(serial) * 86_400_000
  return new Date(utcMs).toISOString().slice(0, 10)
}

function parseWorksheetXml(
  sheetXml: string,
  sharedStrings: readonly string[],
  dateStyleIndices: ReadonlySet<number>,
): string[][] {
  const matrix: string[][] = []
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g
  let rowMatch: RegExpExecArray | null

  while ((rowMatch = rowRegex.exec(sheetXml)) !== null) {
    const rowBody = rowMatch[1] ?? ''
    const cells: string[] = []
    const cellRegex = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g
    let cellMatch: RegExpExecArray | null
    let fallbackCol = 0

    while ((cellMatch = cellRegex.exec(rowBody)) !== null) {
      const attrs = cellMatch[1] ?? ''
      const content = cellMatch[2] ?? ''
      const refMatch = /\br="([A-Z]+)\d+"/.exec(attrs)
      const colIndex = refMatch ? columnLettersToIndex(refMatch[1]!) : fallbackCol
      fallbackCol = colIndex + 1

      const typeMatch = /\bt="([^"]+)"/.exec(attrs)
      const cellType = typeMatch?.[1] ?? ''
      const styleMatch = /\bs="(\d+)"/.exec(attrs)
      const styleIndex = styleMatch ? Number(styleMatch[1]) : -1

      let value = ''
      if (cellType === 'inlineStr') {
        const tRegex = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g
        let tMatch: RegExpExecArray | null
        while ((tMatch = tRegex.exec(content)) !== null) {
          value += decodeXmlEntities(tMatch[1] ?? '')
        }
      } else {
        const vMatch = /<v>([\s\S]*?)<\/v>/.exec(content)
        const raw = vMatch ? decodeXmlEntities(vMatch[1] ?? '') : ''
        if (cellType === 's') {
          value = sharedStrings[Number(raw)] ?? ''
        } else if (cellType === 'b') {
          value = raw === '1' ? 'TRUE' : 'FALSE'
        } else if (raw !== '' && !cellType && dateStyleIndices.has(styleIndex)) {
          const num = Number(raw)
          value = Number.isFinite(num) && num > 0 ? excelSerialToIsoDate(num) : raw
        } else {
          value = raw
        }
      }

      cells[colIndex] = value.trim()
    }

    const normalized = Array.from({ length: cells.length }, (_, i) => cells[i] ?? '')
    if (normalized.some((cell) => cell.length > 0)) {
      matrix.push(normalized)
    }
  }

  return matrix
}

function resolveFirstWorksheetPath(entries: Map<string, ZipEntry>): string {
  if (entries.has('xl/worksheets/sheet1.xml')) return 'xl/worksheets/sheet1.xml'
  for (const name of entries.keys()) {
    if (/^xl\/worksheets\/sheet\d+\.xml$/i.test(name)) return name
  }
  throw new Error('Aucune feuille de calcul trouvée dans ce fichier Excel.')
}

/** Lit un buffer `.xlsx` et retourne la première feuille sous forme `{ headers, rows }`. */
export async function parseXlsxBuffer(buffer: ArrayBuffer | Uint8Array): Promise<RawTable> {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  const entries = parseZipEntries(bytes)

  const sharedEntry = entries.get('xl/sharedStrings.xml')
  const sharedStrings = sharedEntry ? parseSharedStrings(await readZipEntryText(bytes, sharedEntry)) : []

  const stylesEntry = entries.get('xl/styles.xml')
  const dateStyleIndices = stylesEntry ? parseDateStyleIndices(await readZipEntryText(bytes, stylesEntry)) : new Set<number>()

  const sheetPath = resolveFirstWorksheetPath(entries)
  const sheetEntry = entries.get(sheetPath)!
  const matrix = parseWorksheetXml(await readZipEntryText(bytes, sheetEntry), sharedStrings, dateStyleIndices)

  if (matrix.length === 0) return { headers: [], rows: [] }
  const headers = matrix[0]!.map((h) => h.trim())
  const rows = matrix.slice(1).map((row) => headers.map((_, i) => (row[i] ?? '').trim()))
  return { headers, rows }
}
