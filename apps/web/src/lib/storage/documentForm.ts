// Lecture du corps multipart d'un envoi de pièce jointe (transport seulement : la validation de contenu est dans le module).
import * as v from 'valibot'
import { DOCUMENT_MAX_BYTES } from '../../services/document/constants.ts'
import { uploadDocumentFieldsSchema } from '../../services/document/validation.ts'

const MAX_REQUEST_BYTES = DOCUMENT_MAX_BYTES + 50_000

export type DocumentForm =
  | { fields: v.InferOutput<typeof uploadDocumentFieldsSchema>; name: string; bytes: Uint8Array }
  | { error: string; status: 400 | 413 }

export async function readDocumentForm(request: Request): Promise<DocumentForm> {
  // content-length contrôlé AVANT de lire le corps, puis les octets reçus (pas de flux en v1 : tient en mémoire à cette taille).
  if (Number(request.headers.get('content-length') ?? 0) > MAX_REQUEST_BYTES) return { error: 'Fichier trop lourd', status: 413 }
  const form = await request.formData().catch(() => null)
  if (!form) return { error: 'Requête invalide', status: 400 }

  const fields = v.safeParse(uploadDocumentFieldsSchema, {
    resourceType: form.get('resourceType'),
    resourceId: form.get('resourceId'),
    ...(form.get('type') ? { type: form.get('type') } : {}),
  })
  if (!fields.success) return { error: fields.issues[0]?.message ?? 'Champs invalides', status: 400 }

  const file = form.get('file')
  if (!(file instanceof File)) return { error: 'Fichier manquant', status: 400 }
  if (file.size > DOCUMENT_MAX_BYTES) return { error: 'Fichier trop lourd', status: 413 }
  return { fields: fields.output, name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) }
}
