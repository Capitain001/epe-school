import * as v from 'valibot'
import { ATTACHABLE_RESOURCE_TYPES } from '../../lib/storage/storageKeys'
import { validateWithId } from '@/utils/server/validation'
import { DOCUMENT_TYPES } from './constants'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))

export const listDocumentsSchema = v.object({
  resourceType: v.picklist(ATTACHABLE_RESOURCE_TYPES, 'Type de ressource invalide'),
  resourceId: id,
})
export type ListDocumentsInput = v.InferInput<typeof listDocumentsSchema>

export const removeDocumentSchema = v.object({ documentId: id })
export type RemoveDocumentInput = v.InferInput<typeof removeDocumentSchema>

export const updateDocumentTitleDataSchema = v.object({
  // Vide ou null : la pièce n'a plus de titre.
  title: v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(80, '80 caractères au maximum'), v.transform((s) => s.replace(/\s+/g, ' ') || null))),
})
export const updateDocumentTitleSchema = validateWithId('documentId', updateDocumentTitleDataSchema)
export type UpdateDocumentTitleInput = v.InferInput<typeof updateDocumentTitleSchema>

export const uploadDocumentFieldsSchema = v.object({
  resourceType: v.picklist(ATTACHABLE_RESOURCE_TYPES, 'Type de ressource invalide'),
  resourceId: id,
  type: v.optional(v.picklist(DOCUMENT_TYPES, 'Type de document invalide'), 'GENERAL'),
})
