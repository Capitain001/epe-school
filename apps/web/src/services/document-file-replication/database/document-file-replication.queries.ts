import { prisma } from '@/lib/prisma'

/** États de copie pour un stockage cloud donné (maintenance du hub : non caché, toutes écoles). */
export async function getFileReplicationStates(target: string) {
  return prisma.documentFileReplication.findMany({
    where: { target },
    select: { schoolId: true, documentId: true, contentSha256: true, replicatedAt: true, failures: true, lastAttemptAt: true },
  })
}
