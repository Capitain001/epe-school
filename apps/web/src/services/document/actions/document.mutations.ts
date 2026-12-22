'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { removeDocument } from '@/modules/document/removeDocument'
import { updateDocumentTitle } from '@/modules/document/updateDocumentTitle'
import { buildError } from '@/utils/server/error'
import { ERROR_CODES } from '@/config'
import { removeDocumentSchema, updateDocumentTitleSchema, type RemoveDocumentInput, type UpdateDocumentTitleInput } from '../validation'

// L'envoi passe par POST /api/documents (multipart) : une action RPC ne transporte pas d'octets.
export async function removeDocumentAction(input: RemoveDocumentInput) {
  const auth = await authAccess({ permission: { resource: 'DOCUMENT', action: 'DELETE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(removeDocumentSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    const result = await removeDocument({ userId: auth.data.user.id, schoolId: auth.data.schoolId }, parsed.output.documentId)
    if ('error' in result) return { error: result.error, code: result.status === 404 ? ERROR_CODES.NOT_FOUND : ERROR_CODES.FORBIDDEN }
    return { data: result.data }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateDocumentTitleAction(input: UpdateDocumentTitleInput) {
  const auth = await authAccess({ permission: { resource: 'DOCUMENT', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateDocumentTitleSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const result = await updateDocumentTitle({ userId: auth.data.user.id, schoolId: auth.data.schoolId }, parsed.output.documentId, parsed.output.data.title)
    if ('error' in result) return { error: result.error, code: result.status === 404 ? ERROR_CODES.NOT_FOUND : ERROR_CODES.FORBIDDEN }
    return { data: result.data }
  } catch (error) {
    return buildError(error)
  }
}
