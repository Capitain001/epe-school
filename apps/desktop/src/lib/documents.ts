// Envoi et téléchargement des pièces jointes : routes HTTP du hub, hors RPC (les octets ne passent pas par du JSON).
// La liste et la suppression passent par les actions RPC (`getDocumentsAction`, `removeDocumentAction`).
import type { AttachableResourceType, DocumentType } from '@epe/types'
import { NetworkError } from '@epe/rpc'
import { currentHubUrl, hubFetch } from './avatars'
import { buildDocumentDownloadPath, buildDocumentUploadFields, buildDocumentUploadPath, downloadFileName, getDocumentKind, validateDocumentFileBeforeUpload } from './documentAttachments'
import { openDocumentFile } from './native'
import { ActionRefused } from './useApiData'

const hubUrl = () => {
  const url = currentHubUrl()
  if (!url) throw new NetworkError()
  return url
}

export async function uploadDocument(resourceType: AttachableResourceType, resourceId: string, type: DocumentType, file: File) {
  const invalid = validateDocumentFileBeforeUpload(file)
  if (invalid) throw new ActionRefused(invalid)
  const body = new FormData()
  for (const [field, value] of Object.entries(buildDocumentUploadFields(resourceType, resourceId, type))) body.set(field, value)
  body.set('file', file, file.name)
  const response = await hubFetch(buildDocumentUploadPath(hubUrl()), { method: 'POST', body })
  const result = (await response.json().catch(() => null)) as { error?: string } | null
  if (!response.ok) throw new ActionRefused(result?.error ?? 'Le fichier n’a pas pu être enregistré.')
}

/** Télécharge avec l'en-tête d'autorisation (lecture en Blob), puis propose l'enregistrement via un lien temporaire. */
export async function downloadDocument(documentId: string, name: string) {
  const response = await hubFetch(buildDocumentDownloadPath(hubUrl(), documentId))
  if (!response.ok) {
    const result = (await response.json().catch(() => null)) as { error?: string } | null
    throw new ActionRefused(result?.error ?? 'Le fichier n’a pas pu être téléchargé.')
  }
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = downloadFileName(name)
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

/**
 * Ouvre le document dans l'application système dédiée (via Tauri `open_document_file`).
 * L'accès est toujours vérifié par le serveur via `hubFetch` (en-tête Authorization).
 * Hors Tauri (navigateur dev), ouvre le Blob dans un nouvel onglet ou déclenche le téléchargement.
 */
export async function openDocument(documentId: string, name: string) {
  const response = await hubFetch(buildDocumentDownloadPath(hubUrl(), documentId))
  if (!response.ok) {
    const result = (await response.json().catch(() => null)) as { error?: string } | null
    throw new ActionRefused(result?.error ?? 'Vous n’avez pas accès à ce document.')
  }

  const safeName = downloadFileName(name)
  if ('__TAURI_INTERNALS__' in window) {
    const bytes = new Uint8Array(await response.arrayBuffer())
    try {
      await openDocumentFile(safeName, bytes)
      return
    } catch (error) {
      throw new ActionRefused(
        typeof error === 'string'
          ? `Impossible d’ouvrir le fichier dans l’application dédiée : ${error}`
          : 'Impossible d’ouvrir le fichier dans l’application dédiée.',
      )
    }
  }

  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const kind = getDocumentKind(safeName)
  if (kind === 'pdf' || kind === 'image') {
    window.open(url, '_blank', 'noopener,noreferrer')
  } else {
    const link = document.createElement('a')
    link.href = url
    link.download = safeName
    document.body.appendChild(link)
    link.click()
    link.remove()
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
