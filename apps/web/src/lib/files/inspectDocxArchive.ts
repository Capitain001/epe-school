// Inspection d'un DOCX sans décompression : on lit seulement le répertoire central du ZIP (noms d'entrées),
// donc rien à craindre d'une archive piégée (bombe de décompression). Réutilisée et étendue par T4.

const EOCD_SIGNATURE = 0x06054b50
const CENTRAL_SIGNATURE = 0x02014b50
const MAX_ENTRIES = 5000

export type DocxInspection = { ok: true; entries: string[] } | { ok: false; reason: string }

export function inspectDocxArchive(bytes: Uint8Array): DocxInspection {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  // Fin de répertoire central : au plus 22 octets + 65535 de commentaire avant la fin du fichier.
  let eocd = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--) {
    if (view.getUint32(i, true) === EOCD_SIGNATURE) {
      eocd = i
      break
    }
  }
  if (eocd < 0) return { ok: false, reason: 'Archive ZIP invalide' }

  const total = view.getUint16(eocd + 10, true)
  const size = view.getUint32(eocd + 12, true)
  const offset = view.getUint32(eocd + 16, true)
  if (total === 0 || total > MAX_ENTRIES) return { ok: false, reason: 'Archive ZIP invalide' }
  if (offset + size > eocd) return { ok: false, reason: 'Archive ZIP invalide' }

  const decoder = new TextDecoder('utf-8')
  const entries: string[] = []
  let cursor = offset
  for (let n = 0; n < total; n++) {
    if (cursor + 46 > bytes.length || view.getUint32(cursor, true) !== CENTRAL_SIGNATURE) return { ok: false, reason: 'Archive ZIP invalide' }
    const nameLength = view.getUint16(cursor + 28, true)
    const extraLength = view.getUint16(cursor + 30, true)
    const commentLength = view.getUint16(cursor + 32, true)
    if (cursor + 46 + nameLength > bytes.length) return { ok: false, reason: 'Archive ZIP invalide' }
    entries.push(decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength)))
    cursor += 46 + nameLength + extraLength + commentLength
  }

  if (!entries.includes('[Content_Types].xml') || !entries.includes('word/document.xml')) return { ok: false, reason: 'Ce fichier n’est pas un document Word' }
  if (entries.some((name) => name.toLowerCase().endsWith('vbaproject.bin'))) return { ok: false, reason: 'Les documents avec macros sont refusés' }
  return { ok: true, entries }
}
