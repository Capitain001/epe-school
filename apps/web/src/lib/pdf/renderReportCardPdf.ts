// Rendu PDF pur d'un bulletin scolaire A4 depuis son snapshot figé `ReportCard.data` (T3 — Lot 2).
// Déterministe : ne lit aucune table courante, gère le passage en page 2, les accents français,
// les blocs de signature texte (Q5) et le filigrane « RÉVOQUÉ » (Q4).
import { PDFDocument, type PDFPage } from 'pdf-lib'
import { embedPdfFonts, type PdfFontSet } from './fonts.ts'
import { A4_PORTRAIT } from './formats.ts'
import { drawAlignedText, drawDiagonalWatermark, drawHorizontalRule, drawTable, PDF_COLORS, wrapText } from './layout.ts'

export interface ReportCardSnapshotV2 {
  schemaVersion: number
  generatedAt: string
  school?: {
    name: string
    address: string | null
    phone: string | null
    country: string | null
    logoPath: string | null
  }
  academicYear?: { id: string; name: string }
  term?: { id: string; name: string; startDate: string; endDate: string } | null
  student: {
    id: string
    matricule: string
    firstName: string
    lastName: string
    sex?: string | null
    dateOfBirth?: string | null
    birthPlace?: string | null
  }
  classroom: {
    id: string
    name: string
    gradeLevel: string
    series?: string | null
    mainTeacherName?: string | null
  }
  scale: { maxScore: number; passMark: number }
  subjects: Array<{
    subjectId: string
    subjectName: string
    subjectCode: string | null
    coefficient: number
    average: number | null
    weightedScore?: number | null
    appreciation: string | null
  }>
  generalAverage: number | null
  totalCoefficients?: number
  honor: string | null
  councilDecision: { distinction: string | null; appreciation: string | null } | null
  classStats?: {
    studentCount: number
    classAverage: number | null
    minAverage: number | null
    maxAverage: number | null
    rank: number | null
  }
  attendanceSummary?: {
    absentCount: number
    lateCount: number
    justifiedCount: number
  }
}

export interface ReportCardRenderMeta {
  version: number
  status: 'DRAFT' | 'PUBLISHED' | 'REVOKED'
  publishedAt: Date | string | null
  revokedAt: Date | string | null
  revokeReason: string | null
}

const DISTINCTION_LABELS: Record<string, string> = {
  HONOR_ROLL: 'Tableau d’honneur',
  ENCOURAGEMENT: 'Encouragements',
  CONGRATULATIONS: 'Félicitations',
  WARNING_WORK: 'Avertissement travail',
  WARNING_CONDUCT: 'Avertissement conduite',
  BLAME: 'Blâme',
}

function fmtNum(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return value.toFixed(digits).replace('.', ',')
}

function fmtDate(raw: Date | string | null | undefined): string {
  if (!raw) return '—'
  const d = raw instanceof Date ? raw : new Date(raw)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(d)
}

function fmtRank(rank: number | null | undefined, total: number | undefined): string {
  if (!rank || !total) return '—'
  const suffix = rank === 1 ? 'er' : 'e'
  return `${rank}${suffix} / ${total}`
}

function drawFooter(
  page: PDFPage,
  fonts: PdfFontSet,
  meta: ReportCardRenderMeta,
  pageIndex: number,
  totalPages: number,
) {
  const { width, marginX, marginY } = A4_PORTRAIT
  const contentW = width - marginX * 2
  const y = marginY - 4

  drawHorizontalRule(page, marginX, y + 12, contentW, { thickness: 0.5 })
  const leftText =
    meta.status === 'REVOKED'
      ? `BULLETIN RÉVOQUÉ le ${fmtDate(meta.revokedAt)}${meta.revokeReason ? ` — Motif : ${meta.revokeReason}` : ''}`
      : `Édité depuis le bulletin figé v${meta.version} · Publié le ${fmtDate(meta.publishedAt)}`

  drawAlignedText(page, leftText, {
    x: marginX,
    y,
    width: contentW - 70,
    font: meta.status === 'REVOKED' ? fonts.bold : fonts.italic,
    size: 7.5,
    color: meta.status === 'REVOKED' ? PDF_COLORS.watermark : PDF_COLORS.muted,
  })
  drawAlignedText(page, `Page ${pageIndex + 1} / ${totalPages}`, {
    x: marginX + contentW - 70,
    y,
    width: 70,
    font: fonts.regular,
    size: 7.5,
    align: 'right',
    color: PDF_COLORS.muted,
  })
}

/** Génère le PDF A4 déterministe d'un bulletin scolaire depuis son snapshot `ReportCard.data`. */
export async function renderReportCardPdf(
  snapshot: ReportCardSnapshotV2,
  meta: ReportCardRenderMeta,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const fonts = await embedPdfFonts(doc)
  const { width, height, marginX, marginY } = A4_PORTRAIT
  const contentW = width - marginX * 2

  let page = doc.addPage([width, height])
  let y = height - marginY

  // ─── 1. En-tête établissement & titre ──────────────────────────────────────
  const schoolName = snapshot.school?.name || 'Établissement scolaire'
  const schoolSubParts = [snapshot.school?.address, snapshot.school?.phone, snapshot.school?.country].filter(Boolean)
  const periodLabel = snapshot.term ? snapshot.term.name : 'Bulletin annuel'
  const yearLabel = snapshot.academicYear?.name ? `Année scolaire ${snapshot.academicYear.name}` : ''

  drawAlignedText(page, schoolName.toUpperCase(), {
    x: marginX,
    y: y - 13,
    width: contentW * 0.65,
    font: fonts.bold,
    size: 13,
  })
  if (yearLabel) {
    drawAlignedText(page, yearLabel, {
      x: marginX + contentW * 0.65,
      y: y - 12,
      width: contentW * 0.35,
      font: fonts.bold,
      size: 9.5,
      align: 'right',
    })
  }
  y -= 18

  if (schoolSubParts.length > 0) {
    drawAlignedText(page, schoolSubParts.join(' · '), {
      x: marginX,
      y: y - 8,
      width: contentW * 0.68,
      font: fonts.regular,
      size: 8,
      color: PDF_COLORS.muted,
    })
  }
  drawAlignedText(page, `${periodLabel} (v${meta.version})`, {
    x: marginX + contentW * 0.68,
    y: y - 8,
    width: contentW * 0.32,
    font: fonts.regular,
    size: 8.5,
    align: 'right',
    color: PDF_COLORS.muted,
  })
  y -= 18

  drawHorizontalRule(page, marginX, y, contentW, { thickness: 1.2, color: PDF_COLORS.ink })
  y -= 18

  drawAlignedText(page, `BULLETIN DE NOTES — ${periodLabel.toUpperCase()}`, {
    x: marginX,
    y,
    width: contentW,
    font: fonts.bold,
    size: 11.5,
    align: 'center',
  })
  y -= 16

  // ─── 2. Identité élève & classe (encadré sobre bordure complète) ───────────
  const boxHeight = 52
  page.drawRectangle({
    x: marginX,
    y: y - boxHeight,
    width: contentW,
    height: boxHeight,
    color: PDF_COLORS.subtleFill,
    borderColor: PDF_COLORS.border,
    borderWidth: 0.7,
  })

  const fullName = `${snapshot.student.lastName.toUpperCase()} ${snapshot.student.firstName}`
  const birthInfo = [
    snapshot.student.dateOfBirth ? `Né(e) le ${fmtDate(snapshot.student.dateOfBirth)}` : null,
    snapshot.student.birthPlace ? `à ${snapshot.student.birthPlace}` : null,
  ]
    .filter(Boolean)
    .join(' ')

  const colLeftX = marginX + 10
  const colRightX = marginX + contentW * 0.54
  const colW = contentW * 0.44

  drawAlignedText(page, `Élève : ${fullName}`, { x: colLeftX, y: y - 16, width: colW + 25, font: fonts.bold, size: 9.5 })
  drawAlignedText(page, `Matricule : ${snapshot.student.matricule}`, { x: colLeftX, y: y - 30, width: colW, font: fonts.regular, size: 8.5, color: PDF_COLORS.muted })
  if (birthInfo) {
    drawAlignedText(page, birthInfo, { x: colLeftX, y: y - 43, width: colW + 25, font: fonts.regular, size: 8, color: PDF_COLORS.muted })
  }

  const classDesc = [snapshot.classroom.name, snapshot.classroom.gradeLevel, snapshot.classroom.series].filter(Boolean).join(' · ')
  drawAlignedText(page, `Classe : ${classDesc}`, { x: colRightX, y: y - 16, width: colW, font: fonts.bold, size: 9.5 })
  if (snapshot.classroom.mainTeacherName) {
    drawAlignedText(page, `Prof. principal : ${snapshot.classroom.mainTeacherName}`, { x: colRightX, y: y - 30, width: colW, font: fonts.regular, size: 8.5, color: PDF_COLORS.muted })
  }
  if (snapshot.classStats?.studentCount) {
    drawAlignedText(page, `Effectif : ${snapshot.classStats.studentCount} élèves`, { x: colRightX, y: y - 43, width: colW, font: fonts.regular, size: 8, color: PDF_COLORS.muted })
  }

  y -= boxHeight + 14

  // ─── 3. Tableau des matières (avec passage propre en page 2 si nécessaire) ─
  const columns = [
    { header: 'Matière', width: contentW * 0.30 },
    { header: 'Coef.', width: contentW * 0.08, align: 'right' as const },
    { header: `Moy. /${snapshot.scale.maxScore}`, width: contentW * 0.13, align: 'right' as const },
    { header: 'Points', width: contentW * 0.12, align: 'right' as const },
    { header: 'Appréciation', width: contentW * 0.37 },
  ]

  const subjectRows = snapshot.subjects.map((subject) => {
    const weighted =
      subject.weightedScore !== undefined
        ? subject.weightedScore
        : subject.average !== null
          ? Math.round(subject.average * subject.coefficient * 100) / 100
          : null
    return [
      subject.subjectName,
      fmtNum(subject.coefficient, subject.coefficient % 1 === 0 ? 0 : 1),
      fmtNum(subject.average),
      fmtNum(weighted),
      subject.appreciation ?? '',
    ]
  })

  // Découpe les lignes si la table dépasse la zone utile (laisse place au résumé si 1 page).
  const minYBeforeNewPage = marginY + 185
  let startIdx = 0
  while (startIdx < subjectRows.length || (startIdx === 0 && subjectRows.length === 0)) {
    const remaining = subjectRows.slice(startIdx)
    const maxRowsThisPage = Math.max(1, Math.floor((y - (startIdx === 0 ? minYBeforeNewPage : marginY + 50)) / 22))
    const slice = remaining.slice(0, maxRowsThisPage)

    y = drawTable(page, {
      x: marginX,
      startY: y,
      columns,
      rows: slice.length > 0 ? slice : [['Aucune matière évaluée', '—', '—', '—', '']],
      font: fonts.regular,
      boldFont: fonts.bold,
      fontSize: 8.5,
    })

    startIdx += slice.length
    if (startIdx >= subjectRows.length) break

    page = doc.addPage([width, height])
    y = height - marginY
    drawAlignedText(page, `${schoolName} — ${fullName} (${snapshot.classroom.name}) — suite`, {
      x: marginX,
      y: y - 10,
      width: contentW,
      font: fonts.italic,
      size: 8.5,
      color: PDF_COLORS.muted,
    })
    y -= 22
  }

  // Assure la place pour le bloc synthèse + décision + signatures (~170 pt)
  if (y < marginY + 175) {
    page = doc.addPage([width, height])
    y = height - marginY
  }

  y -= 12

  // ─── 4. Synthèse : Moyenne, Rang, Stats classe, Assiduité ──────────────────
  const summaryH = 62
  page.drawRectangle({
    x: marginX,
    y: y - summaryH,
    width: contentW,
    height: summaryH,
    color: PDF_COLORS.subtleFill,
    borderColor: PDF_COLORS.border,
    borderWidth: 0.7,
  })

  const thirdW = contentW / 3
  const totalCoefs =
    snapshot.totalCoefficients ??
    snapshot.subjects.reduce((sum, s) => sum + (s.average !== null ? s.coefficient : 0), 0)

  // Colonne 1 : Moyenne générale & mention
  drawAlignedText(page, 'MOYENNE GÉNÉRALE', { x: marginX + 10, y: y - 14, width: thirdW - 14, font: fonts.bold, size: 7.5, color: PDF_COLORS.muted })
  drawAlignedText(page, `${fmtNum(snapshot.generalAverage)} / ${snapshot.scale.maxScore}`, {
    x: marginX + 10,
    y: y - 31,
    width: thirdW - 14,
    font: fonts.bold,
    size: 13.5,
  })
  drawAlignedText(
    page,
    `Coefs : ${fmtNum(totalCoefs, totalCoefs % 1 === 0 ? 0 : 1)}${snapshot.honor ? ` · ${snapshot.honor}` : ''}`,
    { x: marginX + 10, y: y - 47, width: thirdW - 14, font: fonts.regular, size: 8, color: PDF_COLORS.muted },
  )

  // Colonne 2 : Classement & stats de classe
  const col2X = marginX + thirdW + 10
  drawAlignedText(page, 'CLASSEMENT', { x: col2X, y: y - 14, width: thirdW - 14, font: fonts.bold, size: 7.5, color: PDF_COLORS.muted })
  drawAlignedText(page, `Rang : ${fmtRank(snapshot.classStats?.rank, snapshot.classStats?.studentCount)}`, {
    x: col2X,
    y: y - 29,
    width: thirdW - 14,
    font: fonts.bold,
    size: 9.5,
  })
  drawAlignedText(
    page,
    `Moy. classe : ${fmtNum(snapshot.classStats?.classAverage)} · Min ${fmtNum(snapshot.classStats?.minAverage)} / Max ${fmtNum(snapshot.classStats?.maxAverage)}`,
    { x: col2X, y: y - 45, width: thirdW - 14, font: fonts.regular, size: 7.5, color: PDF_COLORS.muted },
  )

  // Colonne 3 : Assiduité
  const col3X = marginX + thirdW * 2 + 10
  const att = snapshot.attendanceSummary
  drawAlignedText(page, 'ASSIDUITÉ', { x: col3X, y: y - 14, width: thirdW - 14, font: fonts.bold, size: 7.5, color: PDF_COLORS.muted })
  drawAlignedText(page, `Absences : ${att ? att.absentCount : 0}   Retards : ${att ? att.lateCount : 0}`, {
    x: col3X,
    y: y - 29,
    width: thirdW - 14,
    font: fonts.bold,
    size: 8.5,
  })
  drawAlignedText(page, `Justifiées : ${att ? att.justifiedCount : 0}`, {
    x: col3X,
    y: y - 45,
    width: thirdW - 14,
    font: fonts.regular,
    size: 8,
    color: PDF_COLORS.muted,
  })

  y -= summaryH + 14

  // ─── 5. Décision du conseil de classe ──────────────────────────────────────
  drawAlignedText(page, 'Décision et appréciation du conseil de classe', {
    x: marginX,
    y,
    width: contentW,
    font: fonts.bold,
    size: 8.5,
  })
  y -= 12

  const distinctionLabel = snapshot.councilDecision?.distinction
    ? (DISTINCTION_LABELS[snapshot.councilDecision.distinction] ?? snapshot.councilDecision.distinction)
    : null
  const decisionText = [distinctionLabel, snapshot.councilDecision?.appreciation].filter(Boolean).join(' — ') || 'Aucune observation particulière.'
  const decisionLines = wrapText(decisionText, fonts.regular, 8.5, contentW - 12).slice(0, 3)
  for (const line of decisionLines) {
    drawAlignedText(page, line, { x: marginX + 6, y, width: contentW - 12, font: fonts.regular, size: 8.5 })
    y -= 11
  }

  y -= 14

  // ─── 6. Blocs de signatures texte (Q5 actée) ───────────────────────────────
  const sigLabels = ['Le Professeur Principal', 'Le Directeur', 'Le Parent / Tuteur']
  const sigW = contentW / 3
  for (let i = 0; i < sigLabels.length; i += 1) {
    const sx = marginX + i * sigW
    drawAlignedText(page, sigLabels[i]!, {
      x: sx,
      y,
      width: sigW,
      font: fonts.bold,
      size: 8.5,
      align: 'center',
      color: PDF_COLORS.muted,
    })
  }

  // ─── 7. Pieds de page & filigrane éventuel RÉVOQUÉ (Q4 actée) ──────────────
  const pages = doc.getPages()
  for (let i = 0; i < pages.length; i += 1) {
    const p = pages[i]!
    if (meta.status === 'REVOKED') {
      drawDiagonalWatermark(p, fonts.bold, 'RÉVOQUÉ')
    }
    drawFooter(p, fonts, meta, i, pages.length)
  }

  return doc.save()
}

/** Assemble plusieurs PDF de bulletins dans un seul PDF A4 multi-pages (impression en lot par classe). */
export async function mergePdfDocuments(pdfBuffers: readonly Uint8Array[]): Promise<Uint8Array> {
  const merged = await PDFDocument.create()
  for (const bytes of pdfBuffers) {
    const src = await PDFDocument.load(bytes)
    const copiedPages = await merged.copyPages(src, src.getPageIndices())
    for (const page of copiedPages) merged.addPage(page)
  }
  return merged.save()
}
