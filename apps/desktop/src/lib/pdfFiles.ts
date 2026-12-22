/** Ouverture et téléchargement de PDF générés par le hub (bulletins et reçus, T3). */
import { NetworkError } from '@epe/rpc'
import { currentHubUrl, hubFetch } from './avatars'
import { openDocumentFile } from './native'
import {
  buildClassroomReportCardsBatchPdfUrl,
  buildPaymentReceiptPdfUrl,
  buildReportCardPdfUrl,
  extractPdfFileName,
  type ReceiptPdfFormat,
} from './pdfPaths'
import { ActionRefused } from './useApiData'

const hubUrl = () => {
  const url = currentHubUrl()
  if (!url) throw new NetworkError()
  return url
}

async function fetchPdfResponse(url: string): Promise<Response> {
  const response = await hubFetch(url)
  if (!response.ok) {
    const result = (await response.json().catch(() => null)) as { error?: string } | null
    throw new ActionRefused(result?.error ?? 'Le PDF n’a pas pu être généré.')
  }
  return response
}

/** Ouvre un PDF dans le lecteur natif (Tauri `open_document_file`) ou le navigateur, ou le télécharge. */
export async function openPdfFromHub(url: string, fallbackFileName: string, download = false): Promise<void> {
  const response = await fetchPdfResponse(url)
  const fileName = extractPdfFileName(response.headers.get('content-disposition'), fallbackFileName)

  if (!download && '__TAURI_INTERNALS__' in window) {
    const bytes = new Uint8Array(await response.arrayBuffer())
    try {
      await openDocumentFile(fileName, bytes)
      return
    } catch (error) {
      throw new ActionRefused(
        typeof error === 'string'
          ? `Impossible d’ouvrir le PDF dans le lecteur système : ${error}`
          : 'Impossible d’ouvrir le PDF dans le lecteur système.',
      )
    }
  }

  const blob = await response.blob()
  const objectUrl = URL.createObjectURL(blob)
  if (download) {
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000)
    return
  }

  window.open(objectUrl, '_blank', 'noopener,noreferrer')
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
}

export function openReportCardPdf(reportCardId: string, fallbackName: string, download = false) {
  return openPdfFromHub(buildReportCardPdfUrl(hubUrl(), reportCardId, download), fallbackName, download)
}

export function openClassroomReportCardsBatchPdf(
  classroomId: string,
  termId: string | null,
  fallbackName: string,
  download = false,
) {
  return openPdfFromHub(
    buildClassroomReportCardsBatchPdfUrl(hubUrl(), classroomId, termId, download),
    fallbackName,
    download,
  )
}

export function openPaymentReceiptPdf(
  paymentId: string,
  format: ReceiptPdfFormat,
  fallbackName: string,
  download = false,
) {
  return openPdfFromHub(buildPaymentReceiptPdfUrl(hubUrl(), paymentId, format, download), fallbackName, download)
}
