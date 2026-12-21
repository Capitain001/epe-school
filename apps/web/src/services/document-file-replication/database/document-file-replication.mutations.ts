import { prisma } from '@/lib/prisma'

type FileRef = { schoolId: string; documentId: string; target: string; contentSha256: string }

const MAX_ERROR_LENGTH = 200

/** Copie réussie : empreinte mémorisée, compteur d'échecs remis à zéro. */
export async function markFileReplicated(ref: FileRef, now: Date) {
  const base = { contentSha256: ref.contentSha256, replicatedAt: now, failures: 0, lastAttemptAt: now, lastError: null }
  return prisma.documentFileReplication.upsert({
    where: { documentId_target: { documentId: ref.documentId, target: ref.target } },
    create: { schoolId: ref.schoolId, documentId: ref.documentId, target: ref.target, ...base },
    update: base,
    select: { id: true },
  })
}

/** Échec : un de plus (backoff), message court. Une copie déjà réussie d'une autre empreinte repasse à « à renvoyer ». */
export async function markFileReplicationFailed(ref: FileRef, now: Date, reason: string) {
  const lastError = reason.slice(0, MAX_ERROR_LENGTH)
  return prisma.documentFileReplication.upsert({
    where: { documentId_target: { documentId: ref.documentId, target: ref.target } },
    create: { schoolId: ref.schoolId, documentId: ref.documentId, target: ref.target, contentSha256: ref.contentSha256, failures: 1, lastAttemptAt: now, lastError },
    update: { contentSha256: ref.contentSha256, replicatedAt: null, failures: { increment: 1 }, lastAttemptAt: now, lastError },
    select: { id: true },
  })
}

/** Retire les états d'un stockage une fois l'objet supprimé du cloud (rejouable : aucune ligne = rien à faire). */
export async function deleteFileReplicationStates(target: string, documentIds: string[]) {
  if (documentIds.length === 0) return 0
  const result = await prisma.documentFileReplication.deleteMany({ where: { target, documentId: { in: documentIds } } })
  return result.count
}
