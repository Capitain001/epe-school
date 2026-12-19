// Règles pures du journal d'idempotence `SyncReceipt`.

export type SyncOutcomeValue = 'APPLIED' | 'CONFLICT_SERVER_WINS' | 'REJECTED'

export function mapAttendanceResultToOutcome(result: {
  rejectedReason: string | null
  currentUpdatedAt?: string
}): SyncOutcomeValue {
  if (result.rejectedReason === null) return 'APPLIED'
  if (result.currentUpdatedAt) return 'CONFLICT_SERVER_WINS'
  return 'REJECTED'
}

export function replayResponseFromReceipt(outcome: SyncOutcomeValue): { rejectedReason: string | null } {
  if (outcome === 'APPLIED') return { rejectedReason: null }
  if (outcome === 'CONFLICT_SERVER_WINS') {
    return { rejectedReason: 'Le pointage a changé depuis la dernière synchronisation' }
  }
  return { rejectedReason: 'Opération déjà refusée' }
}
