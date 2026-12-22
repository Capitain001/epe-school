// Rendu PDF pur d'un reçu de paiement en 3 formats : A4 duplicata (défaut Q2), A5, et ticket thermique 80 mm (T3 — Lot 3).
// Généré à la volée : filigrane « ANNULÉ » immédiat si `canceledAt != null`, QR de contrôle vectoriel hors ligne.
import { PDFDocument, type PDFPage } from 'pdf-lib'
import { embedPdfFonts, type PdfFontSet } from './fonts.ts'
import {
  A4_PORTRAIT,
  A5_PORTRAIT,
  TICKET_80MM_MARGIN_X,
  TICKET_80MM_MARGIN_Y,
  TICKET_80MM_WIDTH,
  type ReceiptFormat,
} from './formats.ts'
import {
  drawAlignedText,
  drawDiagonalWatermark,
  drawHorizontalRule,
  drawTable,
  PDF_COLORS,
  wrapText,
} from './layout.ts'
import { drawQrCode } from './qr.ts'

export interface PaymentReceiptLine {
  feeLabel: string
  studentName: string
  matricule: string
  classroomName: string
  amount: number
  remainingBalance: number
}

export interface PaymentReceiptData {
  school: {
    name: string
    slug: string
    address: string | null
    phone: string | null
    currency: string
  }
  receiptNumber: string
  amount: number
  method: string
  reference: string | null
  paidAt: Date | string
  cashierName: string | null
  canceledAt: Date | string | null
  cancelReason: string | null
  lines: readonly PaymentReceiptLine[]
}

const METHOD_LABELS: Record<string, string> = {
  CASH: 'Espèces',
  MOBILE_MONEY: 'Mobile Money',
  BANK_TRANSFER: 'Virement bancaire',
  CHECK: 'Chèque',
  CARD: 'Carte bancaire',
}

function fmtMoney(amount: number, currency: string): string {
  const safe = currency?.trim() || 'XOF'
  const formatted = new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: safe === 'XOF' ? 0 : 2,
    maximumFractionDigits: safe === 'XOF' ? 0 : 2,
  })
    .format(amount)
    .replace(/\u202f|\u00a0/g, ' ')
  return `${formatted} ${safe === 'XOF' ? 'FCFA' : safe}`
}

function fmtDateTime(raw: Date | string): string {
  const d = raw instanceof Date ? raw : new Date(raw)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

export function buildReceiptQrPayload(data: PaymentReceiptData): string {
  const iso = data.paidAt instanceof Date ? data.paidAt.toISOString().slice(0, 10) : String(data.paidAt).slice(0, 10)
  return `EPE-REC|${data.receiptNumber}|${data.amount}|${iso}|${data.school.slug}`
}

/** Dessine un exemplaire complet de reçu dans une zone `[originX, originX + boxW] × [bottomY, topY]`. */
function drawReceiptCopy(
  page: PDFPage,
  fonts: PdfFontSet,
  data: PaymentReceiptData,
  region: { x: number; topY: number; bottomY: number; width: number; copyLabel?: string; compact?: boolean },
) {
  const { x, width } = region
  const compact = region.compact ?? false
  let y = region.topY

  // En-tête établissement + libellé de copie (Souche / Famille)
  drawAlignedText(page, data.school.name.toUpperCase(), {
    x,
    y: y - 12,
    width: width * 0.62,
    font: fonts.bold,
    size: compact ? 10.5 : 12,
  })
  drawAlignedText(page, region.copyLabel ? `REÇU DE PAIEMENT · ${region.copyLabel}` : 'REÇU DE PAIEMENT', {
    x: x + width * 0.62,
    y: y - 11,
    width: width * 0.38,
    font: fonts.bold,
    size: compact ? 8 : 8.5,
    align: 'right',
    color: PDF_COLORS.muted,
  })
  y -= compact ? 15 : 17

  const sub = [data.school.address, data.school.phone].filter(Boolean).join(' · ')
  if (sub) {
    drawAlignedText(page, sub, {
      x,
      y: y - 7,
      width: width * 0.62,
      font: fonts.regular,
      size: 7.5,
      color: PDF_COLORS.muted,
    })
  }
  drawAlignedText(page, `N° ${data.receiptNumber}`, {
    x: x + width * 0.62,
    y: y - 8,
    width: width * 0.38,
    font: fonts.bold,
    size: compact ? 9.5 : 10.5,
    align: 'right',
  })
  y -= compact ? 14 : 16

  drawHorizontalRule(page, x, y, width, { thickness: 0.9, color: PDF_COLORS.ink })
  y -= compact ? 12 : 14

  // Méta : date, mode, référence, caissier, élève principal
  const methodLabel = METHOD_LABELS[data.method] ?? data.method
  const refPart = data.reference ? ` · Réf. ${data.reference}` : ''
  const firstStudent = data.lines[0]

  drawAlignedText(page, `Date : ${fmtDateTime(data.paidAt)}`, { x, y, width: width * 0.5, font: fonts.regular, size: 8.5 })
  drawAlignedText(page, `Mode : ${methodLabel}${refPart}`, {
    x: x + width * 0.5,
    y,
    width: width * 0.5,
    font: fonts.regular,
    size: 8.5,
    align: 'right',
  })
  y -= 12

  if (firstStudent) {
    drawAlignedText(page, `Élève : ${firstStudent.studentName} (${firstStudent.matricule}) — ${firstStudent.classroomName}`, {
      x,
      y,
      width: width * 0.68,
      font: fonts.bold,
      size: 8.5,
    })
  }
  if (data.cashierName) {
    drawAlignedText(page, `Caissier : ${data.cashierName}`, {
      x: x + width * 0.68,
      y,
      width: width * 0.32,
      font: fonts.regular,
      size: 8,
      align: 'right',
      color: PDF_COLORS.muted,
    })
  }
  y -= compact ? 12 : 14

  // Tableau des imputations
  const rows = data.lines.map((line) => [
    data.lines.length > 1 ? `${line.feeLabel} (${line.studentName})` : line.feeLabel,
    fmtMoney(line.amount, data.school.currency),
    fmtMoney(line.remainingBalance, data.school.currency),
  ])

  y = drawTable(page, {
    x,
    startY: y,
    columns: [
      { header: 'Désignation du frais', width: width * 0.54 },
      { header: 'Montant versé', width: width * 0.23, align: 'right' },
      { header: 'Reste à payer', width: width * 0.23, align: 'right' },
    ],
    rows: rows.length > 0 ? rows : [['Encaissement', fmtMoney(data.amount, data.school.currency), '—']],
    font: fonts.regular,
    boldFont: fonts.bold,
    fontSize: compact ? 8 : 8.5,
    cellPaddingY: compact ? 3 : 4,
  })

  y -= compact ? 10 : 12

  // Zone totale + QR code vectoriel
  const qrSize = compact ? 54 : 64
  const qrY = Math.max(region.bottomY + 14, y - qrSize)
  drawQrCode(page, buildReceiptQrPayload(data), { x: x + width - qrSize, y: qrY, size: qrSize })

  drawAlignedText(page, 'TOTAL ENCAISSÉ', {
    x,
    y: y - 10,
    width: width - qrSize - 12,
    font: fonts.bold,
    size: 8,
    color: PDF_COLORS.muted,
  })
  drawAlignedText(page, fmtMoney(data.amount, data.school.currency), {
    x,
    y: y - 26,
    width: width - qrSize - 12,
    font: fonts.bold,
    size: compact ? 13 : 15,
  })

  if (data.canceledAt) {
    const cancelText = `REÇU ANNULÉ le ${fmtDateTime(data.canceledAt)}${data.cancelReason ? ` — Motif : ${data.cancelReason}` : ''}`
    const cancelLines = wrapText(cancelText, fonts.bold, 7.5, width - qrSize - 12).slice(0, 2)
    let cy = y - 40
    for (const line of cancelLines) {
      drawAlignedText(page, line, { x, y: cy, width: width - qrSize - 12, font: fonts.bold, size: 7.5, color: PDF_COLORS.watermark })
      cy -= 10
    }
  } else {
    drawAlignedText(page, 'Signature et cachet de la caisse', {
      x,
      y: qrY + 8,
      width: width - qrSize - 12,
      font: fonts.italic,
      size: 7.5,
      color: PDF_COLORS.muted,
    })
  }
}

async function renderTicketReceipt(data: PaymentReceiptData): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const fonts = await embedPdfFonts(doc)
  const contentW = TICKET_80MM_WIDTH - TICKET_80MM_MARGIN_X * 2

  // Hauteur dynamique ajustée au nombre de lignes + bloc annulation éventuel
  const estimatedHeight = 250 + Math.max(1, data.lines.length) * 34 + (data.canceledAt ? 36 : 0)
  const page = doc.addPage([TICKET_80MM_WIDTH, estimatedHeight])

  let y = estimatedHeight - TICKET_80MM_MARGIN_Y - 10
  const x = TICKET_80MM_MARGIN_X

  drawAlignedText(page, data.school.name.toUpperCase(), { x, y, width: contentW, font: fonts.bold, size: 9.5, align: 'center' })
  y -= 11
  if (data.school.phone) {
    drawAlignedText(page, data.school.phone, { x, y, width: contentW, font: fonts.regular, size: 7.5, align: 'center', color: PDF_COLORS.muted })
    y -= 10
  }
  drawAlignedText(page, `REÇU ${data.receiptNumber}`, { x, y, width: contentW, font: fonts.bold, size: 9, align: 'center' })
  y -= 10
  drawAlignedText(page, fmtDateTime(data.paidAt), { x, y, width: contentW, font: fonts.regular, size: 7.5, align: 'center', color: PDF_COLORS.muted })
  y -= 8

  drawHorizontalRule(page, x, y, contentW, { thickness: 0.6, dashed: true })
  y -= 12

  const first = data.lines[0]
  if (first) {
    drawAlignedText(page, `${first.studentName} (${first.matricule})`, { x, y, width: contentW, font: fonts.bold, size: 8 })
    y -= 10
    drawAlignedText(page, `Classe : ${first.classroomName}`, { x, y, width: contentW, font: fonts.regular, size: 7.5, color: PDF_COLORS.muted })
    y -= 12
  }

  for (const line of data.lines) {
    drawAlignedText(page, line.feeLabel, { x, y, width: contentW * 0.58, font: fonts.regular, size: 8 })
    drawAlignedText(page, fmtMoney(line.amount, data.school.currency), { x: x + contentW * 0.58, y, width: contentW * 0.42, font: fonts.bold, size: 8, align: 'right' })
    y -= 10
    drawAlignedText(page, `Reste dû : ${fmtMoney(line.remainingBalance, data.school.currency)}`, { x, y, width: contentW, font: fonts.regular, size: 7, color: PDF_COLORS.muted })
    y -= 12
  }

  drawHorizontalRule(page, x, y, contentW, { thickness: 0.7 })
  y -= 14

  drawAlignedText(page, 'TOTAL PAYÉ', { x, y, width: contentW * 0.45, font: fonts.bold, size: 9 })
  drawAlignedText(page, fmtMoney(data.amount, data.school.currency), { x: x + contentW * 0.45, y, width: contentW * 0.55, font: fonts.bold, size: 9.5, align: 'right' })
  y -= 11

  const methodLabel = METHOD_LABELS[data.method] ?? data.method
  drawAlignedText(page, `Mode : ${methodLabel}${data.reference ? ` (${data.reference})` : ''}`, { x, y, width: contentW, font: fonts.regular, size: 7.5, color: PDF_COLORS.muted })
  y -= 10
  if (data.cashierName) {
    drawAlignedText(page, `Caissier : ${data.cashierName}`, { x, y, width: contentW, font: fonts.regular, size: 7.5, color: PDF_COLORS.muted })
    y -= 10
  }

  if (data.canceledAt) {
    y -= 4
    for (const line of wrapText(`ANNULÉ le ${fmtDateTime(data.canceledAt)}${data.cancelReason ? ` : ${data.cancelReason}` : ''}`, fonts.bold, 7.5, contentW).slice(0, 3)) {
      drawAlignedText(page, line, { x, y, width: contentW, font: fonts.bold, size: 7.5, align: 'center', color: PDF_COLORS.watermark })
      y -= 9
    }
  }

  const qrSize = 64
  drawQrCode(page, buildReceiptQrPayload(data), {
    x: x + (contentW - qrSize) / 2,
    y: Math.max(TICKET_80MM_MARGIN_Y + 6, y - qrSize - 8),
    size: qrSize,
  })

  if (data.canceledAt) {
    drawDiagonalWatermark(page, fonts.bold, 'ANNULÉ')
  }

  return doc.save()
}

/** Génère le PDF d'un reçu de paiement dans le format demandé (`a4` duplicata, `a5` ou `ticket` 80 mm). */
export async function renderPaymentReceiptPdf(
  data: PaymentReceiptData,
  format: ReceiptFormat = 'a4',
): Promise<Uint8Array> {
  if (format === 'ticket') return renderTicketReceipt(data)

  const doc = await PDFDocument.create()
  const fonts = await embedPdfFonts(doc)

  if (format === 'a5') {
    const page = doc.addPage([A5_PORTRAIT.width, A5_PORTRAIT.height])
    drawReceiptCopy(page, fonts, data, {
      x: A5_PORTRAIT.marginX,
      topY: A5_PORTRAIT.height - A5_PORTRAIT.marginY,
      bottomY: A5_PORTRAIT.marginY,
      width: A5_PORTRAIT.width - A5_PORTRAIT.marginX * 2,
    })
    if (data.canceledAt) drawDiagonalWatermark(page, fonts.bold, 'ANNULÉ')
    return doc.save()
  }

  // Format `a4` (défaut Q2) : 2 exemplaires identiques (Souche École + Exemplaire Famille) séparés par une ligne de découpe
  const page = doc.addPage([A4_PORTRAIT.width, A4_PORTRAIT.height])
  const contentW = A4_PORTRAIT.width - A4_PORTRAIT.marginX * 2
  const midY = A4_PORTRAIT.height / 2

  drawReceiptCopy(page, fonts, data, {
    x: A4_PORTRAIT.marginX,
    topY: A4_PORTRAIT.height - A4_PORTRAIT.marginY,
    bottomY: midY + 14,
    width: contentW,
    copyLabel: 'SOUCHE ÉCOLE',
    compact: true,
  })

  drawHorizontalRule(page, A4_PORTRAIT.marginX, midY, contentW, { thickness: 0.7, dashed: true })
  drawAlignedText(page, 'Découper suivant le pointillé', {
    x: A4_PORTRAIT.marginX,
    y: midY + 3,
    width: contentW,
    font: fonts.italic,
    size: 7,
    align: 'center',
    color: PDF_COLORS.muted,
  })

  drawReceiptCopy(page, fonts, data, {
    x: A4_PORTRAIT.marginX,
    topY: midY - 14,
    bottomY: A4_PORTRAIT.marginY,
    width: contentW,
    copyLabel: 'EXEMPLAIRE FAMILLE',
    compact: true,
  })

  if (data.canceledAt) drawDiagonalWatermark(page, fonts.bold, 'ANNULÉ')
  return doc.save()
}
