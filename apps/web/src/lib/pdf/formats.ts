// Formats papier et en-têtes HTTP du moteur PDF hors ligne (T3 — Lot 1).
// Fonctions pures (testables sans disque ni base).

export const MM_TO_PT = 72 / 25.4

export function mmToPt(mm: number): number {
  return Math.round(mm * MM_TO_PT * 100) / 100
}

export interface PageFormat {
  readonly width: number
  readonly height: number
  readonly marginX: number
  readonly marginY: number
}

/** A4 portrait : 210 × 297 mm, marges 14 mm (bulletins & reçus A4 duplicata). */
export const A4_PORTRAIT: PageFormat = {
  width: 595.28,
  height: 841.89,
  marginX: mmToPt(14),
  marginY: mmToPt(14),
}

/** A5 portrait : 148 × 210 mm, marges 10 mm (reçu individuel). */
export const A5_PORTRAIT: PageFormat = {
  width: 419.53,
  height: 595.28,
  marginX: mmToPt(10),
  marginY: mmToPt(10),
}

/** Ticket thermique 80 mm : largeur fixe 226,77 pt, marges 4 mm, hauteur dynamique. */
export const TICKET_80MM_WIDTH = mmToPt(80)
export const TICKET_80MM_MARGIN_X = mmToPt(4)
export const TICKET_80MM_MARGIN_Y = mmToPt(5)

export const RECEIPT_FORMATS = ['a4', 'a5', 'ticket'] as const
export type ReceiptFormat = (typeof RECEIPT_FORMATS)[number]

/** Q2 actée : `a4` (duplicata Souche École + Exemplaire Famille) par défaut. */
export const DEFAULT_RECEIPT_FORMAT: ReceiptFormat = 'a4'

export function parseReceiptFormat(raw: string | null | undefined): ReceiptFormat {
  if (!raw) return DEFAULT_RECEIPT_FORMAT
  const normalized = raw.trim().toLowerCase()
  if (normalized === 'a4' || normalized === 'a5' || normalized === 'ticket') return normalized
  return DEFAULT_RECEIPT_FORMAT
}

export const PDF_SECURITY_HEADERS = {
  'Content-Type': 'application/pdf',
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': 'sandbox',
} as const

/** En-tête Content-Disposition RFC 5987 pour PDF (inline par défaut pour aperçu/impression). */
export function buildPdfContentDisposition(
  fileName: string,
  disposition: 'inline' | 'attachment' = 'inline',
): string {
  const cleaned = fileName
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, '')
    .replace(/[\\/]/g, '_')
    .trim()
  const base = cleaned || 'document'
  const withExt = base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`
  const ascii = withExt.replace(/[^\x20-\x7e]/g, '_').replace(/["\\%;]/g, '_')
  const encoded = encodeURIComponent(withExt).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
  return `${disposition}; filename="${ascii}"; filename*=UTF-8''${encoded}`
}
