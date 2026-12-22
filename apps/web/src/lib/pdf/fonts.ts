// Chargement hors ligne des polices TTF embarquées (OFL NotoSans) pour pdf-lib (T3 — Lot 1).
// Aucun accès réseau : les fichiers vivent dans `apps/web/assets/fonts/` et sont tracés dans `.next/standalone`.
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import fontkit from '@pdf-lib/fontkit'
import type { PDFDocument, PDFFont } from 'pdf-lib'

export interface PdfFontSet {
  regular: PDFFont
  bold: PDFFont
  italic: PDFFont
}

type FontBytes = { regular: Uint8Array; bold: Uint8Array; italic: Uint8Array }

let cachedFontBytes: FontBytes | null = null

function resolveFontsDir(): string {
  const here = path.dirname(fileURLToPath(import.meta.url))
  const candidates = [
    path.resolve(here, '../../../assets/fonts'),
    path.resolve(process.cwd(), 'assets/fonts'),
    path.resolve(process.cwd(), 'apps/web/assets/fonts'),
  ]
  for (const dir of candidates) {
    if (existsSync(path.join(dir, 'NotoSans-Regular.ttf'))) return dir
  }
  throw new Error('Polices PDF introuvables (assets/fonts/NotoSans-Regular.ttf)')
}

function loadFontBytes(): FontBytes {
  if (cachedFontBytes) return cachedFontBytes
  const dir = resolveFontsDir()
  cachedFontBytes = {
    regular: new Uint8Array(readFileSync(path.join(dir, 'NotoSans-Regular.ttf'))),
    bold: new Uint8Array(readFileSync(path.join(dir, 'NotoSans-Bold.ttf'))),
    italic: new Uint8Array(readFileSync(path.join(dir, 'NotoSans-Italic.ttf'))),
  }
  return cachedFontBytes
}

/**
 * Enregistre `fontkit` sur le document et embarque les 3 graisses NotoSans (subsetting automatique)
 * avec prise en charge complète du français (accents, œ, guillemets, tirets, devises).
 */
export async function embedPdfFonts(doc: PDFDocument): Promise<PdfFontSet> {
  doc.registerFontkit(fontkit)
  const bytes = loadFontBytes()
  const [regular, bold, italic] = await Promise.all([
    doc.embedFont(bytes.regular, { subset: true }),
    doc.embedFont(bytes.bold, { subset: true }),
    doc.embedFont(bytes.italic, { subset: true }),
  ])
  return { regular, bold, italic }
}
