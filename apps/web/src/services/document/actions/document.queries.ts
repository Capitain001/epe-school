'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { listDocuments } from '@/modules/document/listDocuments'
import { buildError } from '@/utils/server/error'
import { ERROR_CODES } from '@/config'
import { listDocumentsSchema, type ListDocumentsInput } from '../validation'

export async function listDocumentsAction(input: ListDocumentsInput) {
  const auth = await authAccess({ permission: { resource: 'DOCUMENT', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(listDocumentsSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    const result = await listDocuments({ userId: auth.data.user.id, schoolId: auth.data.schoolId }, parsed.output.resourceType, parsed.output.resourceId)
    if ('error' in result) return { error: result.error, code: result.status === 404 ? ERROR_CODES.NOT_FOUND : ERROR_CODES.FORBIDDEN }
    return { data: result.data }
  } catch (error) {
    return buildError(error)
  }
}
