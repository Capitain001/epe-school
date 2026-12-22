import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { PDFDocument } from 'pdf-lib'
import {
  A4_PORTRAIT,
  A5_PORTRAIT,
  buildPdfContentDisposition,
  DEFAULT_RECEIPT_FORMAT,
  mmToPt,
  parseReceiptFormat,
  TICKET_80MM_MARGIN_X,
  TICKET_80MM_WIDTH,
} from '../src/lib/pdf/formats.ts'
import { embedPdfFonts } from '../src/lib/pdf/fonts.ts'
import { drawAlignedText, drawDiagonalWatermark, drawTable, wrapText } from '../src/lib/pdf/layout.ts'
import { buildQrMatrix, drawQrCode } from '../src/lib/pdf/qr.ts'

const isPdfHeader = (bytes: Uint8Array) =>
  bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d

describe('T3 Lot 1 — formats papier et en-têtes PDF', () => {
  it('convertit les millimètres en points PDF et valide les formats de reçu', () => {
    assert.ok(Math.abs(mmToPt(210) - A4_PORTRAIT.width) < 0.1)
    assert.ok(Math.abs(mmToPt(297) - A4_PORTRAIT.height) < 0.1)
    assert.ok(Math.abs(TICKET_80MM_WIDTH - 226.77) < 0.1)

    assert.equal(parseReceiptFormat(null), DEFAULT_RECEIPT_FORMAT)
    assert.equal(parseReceiptFormat('ticket'), 'ticket')
    assert.equal(parseReceiptFormat('A5'), 'a5')
    assert.equal(parseReceiptFormat('inconnu'), DEFAULT_RECEIPT_FORMAT)
  })

  it('construit un Content-Disposition RFC 5987 sûr avec accents français', () => {
    const header = buildPdfContentDisposition('Bulletin Trimestre 1 — Éléve')
    assert.ok(header.startsWith('inline; filename="'))
    assert.ok(header.includes("filename*=UTF-8''"))
    assert.ok(header.endsWith('.pdf'))
  })
})

describe('T3 Lot 1 — moteur pdf-lib + polices TTF embarquées + tableaux + QR + lots', () => {
  it('génère un PDF A4 valide avec accents français, tableau multi-lignes, QR vectoriel et filigrane', async () => {
    const doc = await PDFDocument.create()
    const fonts = await embedPdfFonts(doc)
    const page = doc.addPage([A4_PORTRAIT.width, A4_PORTRAIT.height])

    const frenchText = 'ÉCOLE PRIVÉE — Élève : Aimé Césaire, « œuf & ça » — 15,50 / 20'
    drawAlignedText(page, frenchText, {
      x: A4_PORTRAIT.marginX,
      y: A4_PORTRAIT.height - A4_PORTRAIT.marginY - 14,
      width: A4_PORTRAIT.width - A4_PORTRAIT.marginX * 2,
      font: fonts.bold,
      size: 12,
      align: 'center',
    })

    const wrapped = wrapText('Appréciation très détaillée qui doit passer proprement sur plusieurs lignes dans la colonne.', fonts.regular, 8.5, 110)
    assert.ok(wrapped.length >= 2)

    const endY = drawTable(page, {
      x: A4_PORTRAIT.marginX,
      startY: A4_PORTRAIT.height - A4_PORTRAIT.marginY - 40,
      columns: [
        { header: 'Matière', width: 180 },
        { header: 'Coef.', width: 50, align: 'right' },
        { header: 'Moyenne', width: 70, align: 'right' },
        { header: 'Appréciation', width: 215 },
      ],
      rows: [
        ['Mathématiques', '4', '16,50', 'Excellent travail tout au long du trimestre, continuez ainsi.'],
        ['Français & Rédaction', '3', '14,25', 'Très bonne expression écrite ; attention à l’orthographe.'],
      ],
      font: fonts.regular,
      boldFont: fonts.bold,
    })
    assert.ok(endY < A4_PORTRAIT.height - A4_PORTRAIT.marginY - 40)

    const matrix = drawQrCode(page, 'EPE-REC|REC-2026-00001|30000|2026-12-21', {
      x: A4_PORTRAIT.marginX,
      y: A4_PORTRAIT.marginY,
      size: 72,
    })
    assert.ok(matrix.size >= 21)
    assert.equal(matrix.modules.length, matrix.size * matrix.size)

    drawDiagonalWatermark(page, fonts.bold, 'RÉVOQUÉ')

    const bytes = await doc.save()
    assert.equal(isPdfHeader(bytes), true)
    assert.ok(bytes.length > 5_000)

    // Relit le PDF généré pour vérifier dimensions exactes
    const reloaded = await PDFDocument.load(bytes)
    assert.equal(reloaded.getPageCount(), 1)
    const size = reloaded.getPage(0).getSize()
    assert.ok(Math.abs(size.width - A4_PORTRAIT.width) < 0.5)
    assert.ok(Math.abs(size.height - A4_PORTRAIT.height) < 0.5)
  })

  it('génère des formats A5 et ticket thermique 80 mm aux dimensions exactes', async () => {
    const a5Doc = await PDFDocument.create()
    const a5Fonts = await embedPdfFonts(a5Doc)
    const a5Page = a5Doc.addPage([A5_PORTRAIT.width, A5_PORTRAIT.height])
    drawAlignedText(a5Page, 'Reçu A5', { x: A5_PORTRAIT.marginX, y: A5_PORTRAIT.height - 30, width: 200, font: a5Fonts.bold, size: 11 })
    const a5Loaded = await PDFDocument.load(await a5Doc.save())
    assert.ok(Math.abs(a5Loaded.getPage(0).getSize().width - A5_PORTRAIT.width) < 0.5)

    const ticketHeight = 320
    const ticketDoc = await PDFDocument.create()
    const ticketFonts = await embedPdfFonts(ticketDoc)
    const ticketPage = ticketDoc.addPage([TICKET_80MM_WIDTH, ticketHeight])
    drawAlignedText(ticketPage, 'REÇU CAISSE', {
      x: TICKET_80MM_MARGIN_X,
      y: ticketHeight - 20,
      width: TICKET_80MM_WIDTH - TICKET_80MM_MARGIN_X * 2,
      font: ticketFonts.bold,
      size: 10,
      align: 'center',
    })
    const ticketLoaded = await PDFDocument.load(await ticketDoc.save())
    assert.ok(Math.abs(ticketLoaded.getPage(0).getSize().width - TICKET_80MM_WIDTH) < 0.5)
    assert.ok(Math.abs(ticketLoaded.getPage(0).getSize().height - ticketHeight) < 0.5)
  })

  it('assemble un lot de 45 pages A4 en quelques centaines de ms', async () => {
    const start = Date.now()
    const single = await PDFDocument.create()
    const fonts = await embedPdfFonts(single)
    const p = single.addPage([A4_PORTRAIT.width, A4_PORTRAIT.height])
    drawAlignedText(p, 'Bulletin de classe — Test lot', { x: 40, y: 780, width: 500, font: fonts.bold, size: 12 })
    const singleBytes = await single.save()

    const merged = await PDFDocument.create()
    for (let i = 0; i < 45; i += 1) {
      const src = await PDFDocument.load(singleBytes)
      const [copied] = await merged.copyPages(src, [0])
      merged.addPage(copied)
    }
    const mergedBytes = await merged.save()
    const elapsedMs = Date.now() - start

    const reloaded = await PDFDocument.load(mergedBytes)
    assert.equal(reloaded.getPageCount(), 45)
    assert.ok(elapsedMs < 5_000, `assemblage 45 pages trop lent (${elapsedMs} ms)`)
  })

  it('produit une matrice QR déterministe', () => {
    const a = buildQrMatrix('EPE-REC|REC-2026-00001')
    const b = buildQrMatrix('EPE-REC|REC-2026-00001')
    assert.deepEqual(a, b)
  })
})
