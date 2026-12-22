import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'
import type { Resource } from '@/generated/prisma/client'

// Le client ne voit jamais `path` ni l'empreinte : le téléchargement se fait par identifiant.
const listSelect = {
  id: true,
  resourceType: true,
  resourceId: true,
  name: true,
  title: true,
  type: true,
  mimeType: true,
  sizeBytes: true,
  createdAt: true,
  uploadedBy: { select: { id: true, firstName: true, lastName: true } },
} as const

/** Documents actifs d'une ressource de l'école. Le filtrage par droit (types MEDICAL…) se fait après le cache, dans le module. */
export async function getDocuments(schoolId: string, resourceType: Resource, resourceId: string) {
  'use cache'
  cacheTag(CACHE.DOCUMENT(schoolId), CACHE.DOCUMENT(schoolId, resourceId))
  cacheLife(CACHE.DOCUMENT.life)

  return prisma.document.findMany({
    where: { schoolId, resourceType, resourceId, deletedAt: null },
    select: listSelect,
    orderBy: { createdAt: 'desc' },
  })
}

/** Lecture non cachée d'un document actif de l'école (autre école, supprimé ou inconnu : null). */
export async function findDocument(documentId: string, schoolId: string) {
  return prisma.document.findFirst({
    where: { id: documentId, schoolId, deletedAt: null },
    select: { id: true, resourceType: true, resourceId: true, name: true, path: true, type: true, mimeType: true, sizeBytes: true, contentSha256: true },
  })
}

/** Toutes les lignes (supprimées comprises) pour rapprocher le disque : maintenance seulement, non cachée, toutes écoles. */
export async function getDocumentFileRefs() {
  return prisma.document.findMany({ select: { id: true, schoolId: true, path: true, deletedAt: true } })
}

/** Octets des documents actifs par école (recalcul du compteur d'usage). */
export async function getActiveDocumentBytesBySchool() {
  const rows = await prisma.document.groupBy({ by: ['schoolId'], where: { deletedAt: null }, _sum: { sizeBytes: true } })
  return new Map(rows.map((row) => [row.schoolId, row._sum.sizeBytes ?? 0]))
}

/** Documents actifs de toutes les écoles, avec empreinte : sert la copie cloud des octets (maintenance du hub, non cachée). */
export async function getActiveDocumentsForReplication() {
  return prisma.document.findMany({
    where: { deletedAt: null },
    select: { id: true, schoolId: true, path: true, mimeType: true, contentSha256: true, deletedAt: true },
    orderBy: { createdAt: 'asc' },
  })
}

/** Toutes les lignes (supprimées comprises) avec empreinte : purge des objets cloud (maintenance du hub, non cachée, toutes écoles). */
export async function getDocumentsForCloudPurge() {
  return prisma.document.findMany({ select: { id: true, schoolId: true, contentSha256: true, deletedAt: true } })
}
