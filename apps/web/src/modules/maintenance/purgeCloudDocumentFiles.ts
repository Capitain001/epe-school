import 'server-only'
import { deleteS3Object, s3Config, type S3Config } from '@/lib/storage/s3'
import { deleteFileReplicationStates, getFileReplicationStates } from '@/services/document-file-replication/server'
import { planCloudObjectPurge } from '@/services/document/replication.policy'
import { getDocumentsForCloudPurge } from '@/services/document/server'
import { fileReplicationTarget } from '@/modules/document/replicateDocumentFiles'

export type CloudPurgeReport = { enabled: boolean; removedObjects: number; cleanedStates: number; failed: number }

/**
 * Purge des copies cloud (D12, suite de T2b) : retire l'objet S3 d'un contenu dont TOUS les documents (même école, même
 * empreinte) sont supprimés depuis plus longtemps que la rétention, puis les états en base. Sans stockage S3 : ne fait rien.
 * Au premier échec du stockage on s'arrête : les états restent, le tour suivant reprend. Ne lève jamais d'erreur réseau.
 */
export async function purgeCloudDocumentFiles(deletedBefore: Date, options: { config?: S3Config | null } = {}): Promise<CloudPurgeReport> {
  const cfg = options.config === undefined ? s3Config() : options.config
  const report: CloudPurgeReport = { enabled: Boolean(cfg), removedObjects: 0, cleanedStates: 0, failed: 0 }
  if (!cfg) return report

  const target = fileReplicationTarget(cfg)
  const [documents, states] = await Promise.all([getDocumentsForCloudPurge(), getFileReplicationStates(target)])
  for (const item of planCloudObjectPurge({ documents, states, deletedBefore })) {
    if (item.deleteObject) {
      if (!(await deleteS3Object(cfg, item.key))) {
        report.failed += 1
        break
      }
      report.removedObjects += 1
    }
    report.cleanedStates += await deleteFileReplicationStates(target, item.documentIds)
  }
  return report
}
