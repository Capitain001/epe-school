// Règles pures de réplication hub ↔ cloud (T1d — D16, D17, D18).

export const REPLICATION_BATCH_SIZE = 500
export const REPLICATION_MIN_BACKOFF_MS = 1_000 // 1 s
export const REPLICATION_MAX_BACKOFF_MS = 300_000 // 5 min
export const ACTIVE_HUB_WINDOW_MS = 24 * 60 * 60 * 1_000 // 24 h

/**
 * Backoff exponentiel D18 : 1 s → 2 s → 4 s → … plafonné à 5 min (300 000 ms).
 * 0 échec ⇒ 0 ms.
 */
export function computeReplicationBackoffMs(consecutiveFailures: number): number {
  if (consecutiveFailures <= 0) return 0
  const exp = Math.min(consecutiveFailures - 1, 16)
  return Math.min(REPLICATION_MIN_BACKOFF_MS * 2 ** exp, REPLICATION_MAX_BACKOFF_MS)
}

/**
 * Détection de réinitialisation du hub (D18) :
 * si le `lastSeq` local du hub est inférieur au dernier `seq` accusé par le cloud,
 * la base du hub a été recréée ⇒ le hub signale `RESET` et se re-réplique intégralement.
 */
export function shouldTriggerReplicationReset(input: {
  hubLastSeq: number
  lastReplicatedSeq: number
}): boolean {
  return input.hubLastSeq < input.lastReplicatedSeq
}

/**
 * Garde D16 : détermine si une école a un hub actif (réplication récente),
 * auquel cas le cloud reste strictement réplica en lecture pour cette école.
 */
export function isSchoolHubActive(
  lastAckAt: Date | null,
  now: Date = new Date(),
  windowMs: number = ACTIVE_HUB_WINDOW_MS,
): boolean {
  if (!lastAckAt) return false
  return now.getTime() - lastAckAt.getTime() <= windowMs
}
