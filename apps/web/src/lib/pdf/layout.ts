// Primitives pures de mise en page PDF : découpage multi-lignes, alignement, tableaux et filigranes (T3 — Lot 1).
import { degrees, rgb, type PDFFont, type PDFPage, type RGB } from 'pdf-lib'

export const PDF_COLORS = {
  ink: rgb(0.08, 0.09, 0.11),
  muted: rgb(0.38, 0.42, 0.48),
  border: rgb(0.82, 0.84, 0.88),
  subtleFill: rgb(0.96, 0.97, 0.98),
  headerFill: rgb(0.93, 0.94, 0.96),
  watermark: rgb(0.78, 0.16, 0.16),
} as const

export type TextAlign = 'left' | 'center' | 'right'

/**
 * Découpe un texte en lignes qui tiennent dans `maxWidth` (en points PDF),
 * en respectant les retours explicites (`\n`) et en coupant les mots trop longs si besoin.
 */
export function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const safeMax = Math.max(fontSize, maxWidth)
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n')
  const lines: string[] = []

  for (const paragraph of paragraphs) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean)
    if (words.length === 0) {
      lines.push('')
      continue
    }

    let current = ''
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word
      if (font.widthOfTextAtSize(candidate, fontSize) <= safeMax) {
        current = candidate
        continue
      }
      if (current) lines.push(current)

      // Si un seul mot dépasse la largeur de colonne, on le coupe par caractères.
      if (font.widthOfTextAtSize(word, fontSize) > safeMax) {
        let chunk = ''
        for (const ch of Array.from(word)) {
          const next = chunk + ch
          if (chunk && font.widthOfTextAtSize(next, fontSize) > safeMax) {
            lines.push(chunk)
            chunk = ch
          } else {
            chunk = next
          }
        }
        current = chunk
      } else {
        current = word
      }
    }
    if (current) lines.push(current)
  }

  return lines.length > 0 ? lines : ['']
}

export function drawAlignedText(
  page: PDFPage,
  text: string,
  options: {
    x: number
    y: number
    width: number
    font: PDFFont
    size: number
    align?: TextAlign
    color?: RGB
  },
) {
  const align = options.align ?? 'left'
  const textWidth = options.font.widthOfTextAtSize(text, options.size)
  let drawX = options.x
  if (align === 'right') drawX = options.x + options.width - textWidth
  else if (align === 'center') drawX = options.x + (options.width - textWidth) / 2

  page.drawText(text, {
    x: drawX,
    y: options.y,
    size: options.size,
    font: options.font,
    color: options.color ?? PDF_COLORS.ink,
  })
}

export function drawHorizontalRule(
  page: PDFPage,
  x: number,
  y: number,
  width: number,
  options: { thickness?: number; color?: RGB; dashed?: boolean } = {},
) {
  page.drawLine({
    start: { x, y },
    end: { x: x + width, y },
    thickness: options.thickness ?? 0.6,
    color: options.color ?? PDF_COLORS.border,
    ...(options.dashed ? { dashArray: [4, 3] } : {}),
  })
}

/** Filigrane diagonal centré (utilisé pour `RÉVOQUÉ` sur un bulletin et `ANNULÉ` sur un reçu). */
export function drawDiagonalWatermark(
  page: PDFPage,
  font: PDFFont,
  label: string,
  options: { color?: RGB; opacity?: number } = {},
) {
  const { width, height } = page.getSize()
  const size = Math.min(width, height) * 0.13
  const textWidth = font.widthOfTextAtSize(label, size)
  const rad = (35 * Math.PI) / 180
  const dx = (textWidth / 2) * Math.cos(rad)
  const dy = (textWidth / 2) * Math.sin(rad)

  page.drawText(label, {
    x: width / 2 - dx,
    y: height / 2 - dy,
    size,
    font,
    color: options.color ?? PDF_COLORS.watermark,
    opacity: options.opacity ?? 0.18,
    rotate: degrees(35),
  })
}

export interface TableColumn {
  readonly header: string
  readonly width: number
  readonly align?: TextAlign
}

/**
 * Dessine un tableau sobre (bordures fines, retour à la ligne automatique par cellule)
 * à partir de `startY` (vers le bas) et rend la nouvelle ordonnée `y` sous le tableau.
 */
export function drawTable(
  page: PDFPage,
  options: {
    x: number
    startY: number
    columns: readonly TableColumn[]
    rows: readonly (readonly string[])[]
    font: PDFFont
    boldFont: PDFFont
    fontSize?: number
    headerFontSize?: number
    cellPaddingX?: number
    cellPaddingY?: number
  },
): number {
  const fontSize = options.fontSize ?? 8.5
  const headerSize = options.headerFontSize ?? fontSize
  const padX = options.cellPaddingX ?? 5
  const padY = options.cellPaddingY ?? 4
  const lineHeight = fontSize * 1.28
  const totalWidth = options.columns.reduce((sum, col) => sum + col.width, 0)

  let y = options.startY

  // En-tête du tableau
  const headerHeight = headerSize + padY * 2 + 2
  page.drawRectangle({
    x: options.x,
    y: y - headerHeight,
    width: totalWidth,
    height: headerHeight,
    color: PDF_COLORS.headerFill,
  })
  drawHorizontalRule(page, options.x, y, totalWidth, { thickness: 0.8 })
  drawHorizontalRule(page, options.x, y - headerHeight, totalWidth, { thickness: 0.8 })

  let colX = options.x
  for (const col of options.columns) {
    drawAlignedText(page, col.header, {
      x: colX + padX,
      y: y - padY - headerSize + 1,
      width: col.width - padX * 2,
      font: options.boldFont,
      size: headerSize,
      align: col.align ?? 'left',
      color: PDF_COLORS.ink,
    })
    colX += col.width
  }
  y -= headerHeight

  // Lignes de données
  for (let rowIdx = 0; rowIdx < options.rows.length; rowIdx += 1) {
    const row = options.rows[rowIdx]!
    const wrappedCells = options.columns.map((col, idx) =>
      wrapText(row[idx] ?? '', options.font, fontSize, col.width - padX * 2),
    )
    const maxLines = Math.max(1, ...wrappedCells.map((lines) => lines.length))
    const rowHeight = maxLines * lineHeight + padY * 2

    if (rowIdx % 2 === 1) {
      page.drawRectangle({
        x: options.x,
        y: y - rowHeight,
        width: totalWidth,
        height: rowHeight,
        color: PDF_COLORS.subtleFill,
      })
    }

    let cx = options.x
    for (let colIdx = 0; colIdx < options.columns.length; colIdx += 1) {
      const col = options.columns[colIdx]!
      const lines = wrappedCells[colIdx]!
      for (let lineIdx = 0; lineIdx < lines.length; lineIdx += 1) {
        drawAlignedText(page, lines[lineIdx]!, {
          x: cx + padX,
          y: y - padY - fontSize - lineIdx * lineHeight + 1,
          width: col.width - padX * 2,
          font: options.font,
          size: fontSize,
          align: col.align ?? 'left',
          color: PDF_COLORS.ink,
        })
      }
      cx += col.width
    }

    y -= rowHeight
    drawHorizontalRule(page, options.x, y, totalWidth, { thickness: 0.5 })
  }

  return y
}
