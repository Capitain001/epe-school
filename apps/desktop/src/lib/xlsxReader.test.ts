import { describe, expect, test } from 'bun:test'
import { parseXlsxBuffer } from './xlsxReader'

async function deflateRaw(input: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([input as unknown as BlobPart]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** Construit un buffer ZIP valide (compressé DEFLATE) pour tester le lecteur `.xlsx`. */
async function buildZip(files: Record<string, string>): Promise<Uint8Array> {
  const encoder = new TextEncoder()
  const localParts: Uint8Array[] = []
  const centralParts: Uint8Array[] = []
  let offset = 0

  for (const [name, content] of Object.entries(files)) {
    const nameBytes = encoder.encode(name)
    const rawBytes = encoder.encode(content)
    const compBytes = await deflateRaw(rawBytes)

    const localHeader = new Uint8Array(30 + nameBytes.length)
    const lv = new DataView(localHeader.buffer)
    lv.setUint32(0, 0x04034b50, true)
    lv.setUint16(4, 20, true)
    lv.setUint16(8, 8, true) // deflate
    lv.setUint32(18, compBytes.length, true)
    lv.setUint32(22, rawBytes.length, true)
    lv.setUint16(26, nameBytes.length, true)
    localHeader.set(nameBytes, 30)

    const centralHeader = new Uint8Array(46 + nameBytes.length)
    const cv = new DataView(centralHeader.buffer)
    cv.setUint32(0, 0x02014b50, true)
    cv.setUint16(4, 20, true)
    cv.setUint16(6, 20, true)
    cv.setUint16(10, 8, true)
    cv.setUint32(20, compBytes.length, true)
    cv.setUint32(24, rawBytes.length, true)
    cv.setUint16(28, nameBytes.length, true)
    cv.setUint32(42, offset, true)
    centralHeader.set(nameBytes, 46)

    localParts.push(localHeader, compBytes)
    centralParts.push(centralHeader)
    offset += localHeader.length + compBytes.length
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0)
  const eocd = new Uint8Array(22)
  const ev = new DataView(eocd.buffer)
  ev.setUint32(0, 0x06054b50, true)
  ev.setUint16(8, Object.keys(files).length, true)
  ev.setUint16(10, Object.keys(files).length, true)
  ev.setUint32(12, centralSize, true)
  ev.setUint32(16, offset, true)

  const total = offset + centralSize + eocd.length
  const out = new Uint8Array(total)
  let pos = 0
  for (const part of [...localParts, ...centralParts, eocd]) {
    out.set(part, pos)
    pos += part.length
  }
  return out
}

describe('xlsxReader', () => {
  test('lit sharedStrings, inlineStr, cellules vides et dates numériques Excel', async () => {
    const sharedStrings =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<sst><si><t>Nom</t></si><si><t>Prénom</t></si><si><t>Date de naissance</t></si><si><t>Classe</t></si>' +
      '<si><t>MENSAH</t></si><si><r><t>Élo</t></r><r><t>ïse</t></r></si></sst>'

    const styles =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<styleSheet><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>'

    // 41771 = 2014-05-12 dans le calendrier Excel 1900
    const sheet1 =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<worksheet><sheetData>' +
      '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c></row>' +
      '<row r="2"><c r="A2" t="s"><v>4</v></c><c r="B2" t="s"><v>5</v></c><c r="C2" s="1"><v>41771</v></c><c r="D2" t="inlineStr"><is><t>6e A</t></is></c></row>' +
      '</sheetData></worksheet>'

    const zip = await buildZip({
      'xl/sharedStrings.xml': sharedStrings,
      'xl/styles.xml': styles,
      'xl/worksheets/sheet1.xml': sheet1,
    })

    const table = await parseXlsxBuffer(zip)
    expect(table.headers).toEqual(['Nom', 'Prénom', 'Date de naissance', 'Classe'])
    expect(table.rows).toEqual([['MENSAH', 'Éloïse', '2014-05-12', '6e A']])
  })

  test('rejette un buffer non-ZIP avec un message clair', async () => {
    await expect(parseXlsxBuffer(new TextEncoder().encode('pas un xlsx'))).rejects.toThrow(/Excel invalide/)
  })
})
