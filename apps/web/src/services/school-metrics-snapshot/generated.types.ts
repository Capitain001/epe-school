// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types school-metrics-snapshot
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { upsertSchoolMetricsSnapshotInTx, getSchoolMetricsSnapshots } from './database'

export type UpsertSchoolMetricsSnapshotInTxDto = Awaited<ReturnType<typeof upsertSchoolMetricsSnapshotInTx>>
export type GetSchoolMetricsSnapshotsDto = Awaited<ReturnType<typeof getSchoolMetricsSnapshots>>
