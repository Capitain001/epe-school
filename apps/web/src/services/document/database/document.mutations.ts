import type { Prisma, Resource, DocumentType } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'

export type CreateDocumentData = {
  id: string
  schoolId: string
  resourceType: Resource
  resourceId: string
  uploadedById: string
  name: string
  path: string
  type: DocumentType
  mimeType: string
  sizeBytes: number
  contentSha256: string
}

/** À appeler dans la transaction qui réserve aussi le stockage (D5). */
export async function createDocumentInTx(tx: Prisma.TransactionClient, data: CreateDocumentData) {
  return tx.document.create({
    data,
    select: { id: true, resourceType: true, resourceId: true, name: true, type: true, mimeType: true, sizeBytes: true, createdAt: true },
  })
}

/** Suppression logique : la ligne reste (historique), le fichier est purgé après le délai de rétention. */
export async function softDeleteDocumentInTx(tx: Prisma.TransactionClient, documentId: string, schoolId: string) {
  const result = await tx.document.updateMany({ where: { id: documentId, schoolId, deletedAt: null }, data: { deletedAt: new Date() } })
  return result.count === 1
}

export async function setDocumentTitle(documentId: string, schoolId: string, title: string | null) {
  const result = await prisma.document.updateMany({ where: { id: documentId, schoolId, deletedAt: null }, data: { title } })
  return result.count === 1
}
