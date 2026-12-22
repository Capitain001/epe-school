/** Helpers purs pour les URLs et préférences d'impression PDF côté bureau (T3). */

export type ReceiptPdfFormat = 'a4' | 'a5' | 'ticket'

export const DEFAULT_RECEIPT_PDF_FORMAT: ReceiptPdfFormat = 'a4'

export const RECEIPT_PDF_FORMATS: readonly { value: ReceiptPdfFormat; label: string }[] = [
  { value: 'a4', label: 'A4 duplicata' },
  { value: 'a5', label: 'A5' },
  { value: 'ticket', label: 'Ticket 80 mm' },
] as const

export const RECEIPT_FORMAT_STORAGE_KEY = 'epe:receipt-pdf-format'

const trimBase = (hubUrl: string) => hubUrl.replace(/\/+$/, '')

export function parseReceiptPdfFormat(raw: string | null | undefined): ReceiptPdfFormat {
  if (raw === 'a4' || raw === 'a5' || raw === 'ticket') return raw
  return DEFAULT_RECEIPT_PDF_FORMAT
}

export function readSavedReceiptFormat(): ReceiptPdfFormat {
  try {
    return parseReceiptPdfFormat(globalThis.localStorage?.getItem(RECEIPT_FORMAT_STORAGE_KEY))
  } catch {
    return DEFAULT_RECEIPT_PDF_FORMAT
  }
}

export function saveReceiptFormat(format: ReceiptPdfFormat): void {
  try {
    globalThis.localStorage?.setItem(RECEIPT_FORMAT_STORAGE_KEY, format)
  } catch {
    // Ignore les erreurs de stockage privé/restreint.
  }
}

export function buildReportCardPdfUrl(hubUrl: string, reportCardId: string, download = false): string {
  const base = `${trimBase(hubUrl)}/api/report-cards/${encodeURIComponent(reportCardId)}/pdf`
  return download ? `${base}?download=1` : base
}

export function buildClassroomReportCardsBatchPdfUrl(
  hubUrl: string,
  classroomId: string,
  termId: string | null,
  download = false,
): string {
  const params = new URLSearchParams({ classroomId })
  if (termId) params.set('termId', termId)
  if (download) params.set('download', '1')
  return `${trimBase(hubUrl)}/api/report-cards/batch/pdf?${params.toString()}`
}

export function buildPaymentReceiptPdfUrl(
  hubUrl: string,
  paymentId: string,
  format: ReceiptPdfFormat = DEFAULT_RECEIPT_PDF_FORMAT,
  download = false,
): string {
  const params = new URLSearchParams({ format })
  if (download) params.set('download', '1')
  return `${trimBase(hubUrl)}/api/payments/${encodeURIComponent(paymentId)}/receipt?${params.toString()}`
}

/** Extrait le nom de fichier de l'en-tête Content-Disposition, avec repli sécurisé en `.pdf`. */
export function extractPdfFileName(contentDisposition: string | null | undefined, fallback: string): string {
  const sanitize = (raw: string) =>
    raw
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, '-')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')

  let candidate = ''
  if (contentDisposition) {
    const quoted = /filename="([^"]+)"/i.exec(contentDisposition)
    const bare = /filename=([^;\s]+)/i.exec(contentDisposition)
    candidate = sanitize(quoted?.[1] ?? bare?.[1] ?? '')
  }

  if (!candidate) candidate = sanitize(fallback) || 'document.pdf'
  return candidate.toLowerCase().endsWith('.pdf') ? candidate : `${candidate}.pdf`
}
