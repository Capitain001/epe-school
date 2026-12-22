import 'server-only'
import { mergePdfDocuments, renderReportCardPdf, type ReportCardSnapshotV2 } from '@/lib/pdf/renderReportCardPdf'
import { buildReportCardKey, parseStoredFileKey } from '@/lib/storage/storageKeys'
import { readStoredFile, writeStoredFile } from '@/lib/storage/storedFiles'
import {
  findReportCardForPdf,
  getPublishedReportCardsForBatchPdf,
  setReportCardPdfPath,
} from '@/services/report-card/server'

export type ReportCardPdfResult =
  | { data: { bytes: Uint8Array; fileName: string; fromCache: boolean } }
  | { error: string; status: number }

function buildReportCardFileName(snapshot: ReportCardSnapshotV2, version: number, revoked: boolean) {
  const student = `${snapshot.student.lastName}-${snapshot.student.firstName}`.trim()
  const period = snapshot.term?.name ?? 'Annuel'
  const suffix = revoked ? `-v${version}-REVOQUE` : `-v${version}`
  return `Bulletin-${student}-${period}${suffix}.pdf`
}

async function ensurePublishedReportCardBytes(reportCard: {
  id: string
  schoolId: string
  version: number
  status: 'DRAFT' | 'PUBLISHED' | 'REVOKED'
  data: unknown
  pdfPath: string | null
  publishedAt: Date | null
  revokedAt: Date | null
  revokeReason: string | null
}): Promise<{ bytes: Uint8Array; fromCache: boolean }> {
  const snapshot = reportCard.data as unknown as ReportCardSnapshotV2

  // Bulletin RÉVOQUÉ (Q4) : toujours rendu avec filigrane « RÉVOQUÉ », jamais le PDF PUBLISHED brut du disque.
  if (reportCard.status === 'REVOKED') {
    const bytes = await renderReportCardPdf(snapshot, {
      version: reportCard.version,
      status: 'REVOKED',
      publishedAt: reportCard.publishedAt,
      revokedAt: reportCard.revokedAt,
      revokeReason: reportCard.revokeReason,
    })
    return { bytes, fromCache: false }
  }

  // Bulletin PUBLISHED : lit le cache disque si présent et valide, sinon régénère depuis `data` et persiste `pdfPath`.
  if (reportCard.pdfPath) {
    const parsedKey = parseStoredFileKey(reportCard.pdfPath)
    if (parsedKey && parsedKey.family === 'report-cards' && parsedKey.schoolId === reportCard.schoolId) {
      const cached = await readStoredFile(reportCard.pdfPath)
      if (cached) return { bytes: cached, fromCache: true }
    }
  }

  const bytes = await renderReportCardPdf(snapshot, {
    version: reportCard.version,
    status: 'PUBLISHED',
    publishedAt: reportCard.publishedAt,
    revokedAt: null,
    revokeReason: null,
  })
  const key = buildReportCardKey({
    schoolId: reportCard.schoolId,
    reportCardId: reportCard.id,
    version: reportCard.version,
  })
  await writeStoredFile(key, bytes)
  if (reportCard.pdfPath !== key) {
    await setReportCardPdfPath(reportCard.id, reportCard.schoolId, key)
  }
  return { bytes, fromCache: false }
}

/** Retourne (ou génère et met en cache disque) le PDF d'un bulletin figé (`ReportCard.pdfPath`, T3 D2). */
export async function getOrGenerateReportCardPdf(
  schoolId: string,
  reportCardId: string,
): Promise<ReportCardPdfResult> {
  const reportCard = await findReportCardForPdf(reportCardId, schoolId)
  if (!reportCard) return { error: 'Bulletin introuvable', status: 404 }
  if (reportCard.status === 'DRAFT') {
    return { error: 'Ce bulletin est encore en brouillon : publiez-le avant impression.', status: 409 }
  }

  const snapshot = reportCard.data as unknown as ReportCardSnapshotV2
  const { bytes, fromCache } = await ensurePublishedReportCardBytes(reportCard)
  return {
    data: {
      bytes,
      fileName: buildReportCardFileName(snapshot, reportCard.version, reportCard.status === 'REVOKED'),
      fromCache,
    },
  }
}

/** Assemble tous les bulletins PUBLISHED d'une classe × période en un seul PDF A4 multi-pages (T3 D3). */
export async function generateClassroomBatchReportCardsPdf(
  schoolId: string,
  classroomId: string,
  termId: string | null,
): Promise<{ data: { bytes: Uint8Array; fileName: string; count: number } } | { error: string; status: number }> {
  const cards = await getPublishedReportCardsForBatchPdf(schoolId, classroomId, termId)
  if (cards.length === 0) {
    return { error: 'Aucun bulletin publié pour cette classe et cette période.', status: 404 }
  }

  const buffers: Uint8Array[] = []
  for (const card of cards) {
    const { bytes } = await ensurePublishedReportCardBytes(card)
    buffers.push(bytes)
  }

  const first = cards[0]!.data as unknown as ReportCardSnapshotV2
  const className = first.classroom?.name ?? 'Classe'
  const periodName = first.term?.name ?? 'Annuel'
  const merged = await mergePdfDocuments(buffers)

  return {
    data: {
      bytes: merged,
      fileName: `Bulletins-${className}-${periodName}.pdf`,
      count: cards.length,
    },
  }
}
