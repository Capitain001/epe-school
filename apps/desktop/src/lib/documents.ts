// Envoi et téléchargement des pièces jointes : routes HTTP du hub, hors RPC (les octets ne passent pas par du JSON).
// La liste et la suppression passent par les actions RPC (`listDocumentsAction`, `removeDocumentAction`).
import type { AttachableResourceType, DocumentType } from '@epe/types'
import { NetworkError } from '@epe/rpc'
import { currentHubUrl, hubFetch } from './avatars'
import { buildDocumentDownloadPath, buildDocumentUploadFields, buildDocumentUploadPath, downloadFileName, validateDocumentFileBeforeUpload } from './documentAttachments'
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
