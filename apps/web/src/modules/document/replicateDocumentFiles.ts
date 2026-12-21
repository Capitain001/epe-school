import 'server-only'
import { createHash } from 'node:crypto'
import { headS3Object, putS3Object, s3Config, type S3Config } from '@/lib/storage/s3'
import { readStoredFile } from '@/lib/storage/storedFiles'
import { getFileReplicationStates, markFileReplicated, markFileReplicationFailed } from '@/services/document-file-replication/server'
import { buildCloudObjectKey, planFileUploads } from '@/services/document/replication.policy'
import { getActiveDocumentsForReplication } from '@/services/document/server'

/** Documents envoyés par passage : borne la durée d'un tour du hub (10 Mo maximum chacun). */
export const FILE_REPLICATION_BATCH_SIZE = 20

export type FileReplicationReport = { enabled: boolean; sent: number; alreadyThere: number; failed: number; unreachable: boolean }

/** Identifiant d'un compartiment : changer de stockage ou de compartiment recrée toutes les copies. */
export const fileReplicationTarget = (cfg: S3Config) => `${cfg.endpoint}/${cfg.bucket}`

/**
 * Copie cloud des octets des pièces jointes (T2b). Le hub reste la source de vérité ; l'état est tenu en base
 * (`DocumentFileReplication`), repris après redémarrage, avec backoff D18. Sans variables S3, ne fait rien.
 * Idempotent : la clé est l'empreinte du contenu, rejouer ne change rien.
 */
export async function replicateDocumentFiles(options: { config?: S3Config | null; now?: Date; limit?: number } = {}): Promise<FileReplicationReport> {
  const cfg = options.config === undefined ? s3Config() : options.config
  const report: FileReplicationReport = { enabled: Boolean(cfg), sent: 0, alreadyThere: 0, failed: 0, unreachable: false }
  if (!cfg) return report

  const now = options.now ?? new Date()
  const target = fileReplicationTarget(cfg)
  const [documents, states] = await Promise.all([getActiveDocumentsForReplication(), getFileReplicationStates(target)])
  const due = planFileUploads({ documents, states, now, limit: options.limit ?? FILE_REPLICATION_BATCH_SIZE })

  for (const document of due) {
    const ref = { schoolId: document.schoolId, documentId: document.id, target, contentSha256: document.contentSha256 }
    const fail = async (reason: string) => {
      report.failed += 1
      await markFileReplicationFailed(ref, now, reason)
    }

    const key = buildCloudObjectKey(document.schoolId, document.contentSha256)
    if (!key) {
      await fail('Clé cloud invalide')
      continue
    }
    const bytes = await readStoredFile(document.path)
    if (!bytes) {
      await fail('Fichier absent du hub')
      continue
    }
    // Jamais de copie d'un fichier corrompu : le cloud ne doit pas figer une mauvaise version sous cette empreinte.
    if (createHash('sha256').update(bytes).digest('hex') !== document.contentSha256) {
      await fail('Empreinte locale différente')
      continue
    }

    const exists = await headS3Object(cfg, key)
    if (exists === null) {
      // Stockage injoignable : on s'arrête, le backoff gère la reprise (pas de martèlement document par document).
      report.unreachable = true
      await fail('Stockage injoignable')
      break
    }
    if (exists) {
      report.alreadyThere += 1
      await markFileReplicated(ref, now)
      continue
    }
    if (await putS3Object(cfg, key, bytes, document.mimeType)) {
      report.sent += 1
      await markFileReplicated(ref, now)
    } else {
      await fail('Envoi refusé ou interrompu')
    }
  }
  return report
}
