// Génération vectorielle de QR codes hors ligne pour les reçus PDF (T3 — Lot 1).
// Zéro PNG, zéro canvas natif : chaque module est dessiné en rectangle vectoriel net à toute résolution.
import QRCode from 'qrcode'
import { rgb, type PDFPage, type RGB } from 'pdf-lib'

export interface QrMatrix {
  size: number
  /** `true` = module foncé. Indexation `row * size + col`. */
  modules: readonly boolean[]
}

/** Calcule la matrice QR (niveau de correction M) en mémoire, sans accès réseau ni image. */
export function buildQrMatrix(text: string): QrMatrix {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' })
  const size = qr.modules.size
  const modules: boolean[] = new Array(size * size)
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      modules[row * size + col] = Boolean(qr.modules.get(row, col))
    }
  }
  return { size, modules }
}

/**
 * Dessine un QR code vectoriel dans le carré `[x, x + size] × [y, y + size]` (coordonnées PDF bas-gauche).
 * Ajoute une zone calme (quiet zone) de 2 modules autour du symbole pour garantir la lecture.
 */
export function drawQrCode(
  page: PDFPage,
  text: string,
  options: { x: number; y: number; size: number; color?: RGB; quietZoneModules?: number },
): QrMatrix {
  const matrix = buildQrMatrix(text)
  const quiet = options.quietZoneModules ?? 2
  const totalModules = matrix.size + quiet * 2
  const cell = options.size / totalModules
  const color = options.color ?? rgb(0.08, 0.09, 0.11)

  for (let row = 0; row < matrix.size; row += 1) {
    for (let col = 0; col < matrix.size; col += 1) {
      if (!matrix.modules[row * matrix.size + col]) continue
      const px = options.x + (col + quiet) * cell
      // En PDF, y croît vers le haut : la ligne 0 est en haut du carré.
      const py = options.y + options.size - (row + quiet + 1) * cell
      page.drawRectangle({
        x: px,
        y: py,
        width: cell + 0.05,
        height: cell + 0.05,
        color,
      })
    }
  }
  return matrix
}
