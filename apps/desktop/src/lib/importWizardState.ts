// État pur et règles d'affichage de l'assistant d'import élèves (pas-à-pas + séparation brouillon/historique).

export type ImportWizardStep = 'file' | 'mapping' | 'preview' | 'done'

export type PreviewRowAction = 'CREATE' | 'FORMER_STUDENT' | 'HOMONYM' | 'ERROR'

export type RowDecision = {
  student?: 'CREATE' | 'READMIT' | 'SKIP'
  guardian?: 'REUSE' | 'NEW'
}

export type PreviewRowSummary = {
  rowNumber: number
  action: PreviewRowAction
  guardianMatch: { kind: 'CREATE' | 'REUSE' | 'CONFIRM' } | null
}

export type PreviewFilter = 'ALL' | 'CREATE' | 'DECIDE' | 'ERROR'

/** Sépare strictement les brouillons `PREVIEW` de l'historique des lots terminés (`APPLIED` / `CANCELED`). */
export function partitionImportBatches<T extends { id: string; status: string; kind: string }>(
  batches: readonly T[],
  activePreviewId: string | null,
) {
  const orphanStudentDrafts: T[] = []
  const completedHistory: T[] = []

  for (const batch of batches) {
    if (batch.status === 'PREVIEW') {
      if (batch.kind === 'STUDENTS' && batch.id !== activePreviewId) {
        orphanStudentDrafts.push(batch)
      }
      continue
    }
    completedHistory.push(batch)
  }

  return { orphanStudentDrafts, completedHistory }
}

/** Indique si une ligne de l'aperçu requiert au moins un choix explicite de l'utilisateur. */
export function rowNeedsDecision(row: PreviewRowSummary): boolean {
  if (row.action === 'ERROR') return false
  if (row.action === 'FORMER_STUDENT' || row.action === 'HOMONYM') return true
  return row.guardianMatch?.kind === 'CONFIRM'
}

/** Indique si tous les choix attendus pour une ligne donnée sont renseignés. */
export function isRowDecisionComplete(row: PreviewRowSummary, decision: RowDecision | undefined): boolean {
  if (row.action === 'ERROR') return true

  if (row.action === 'FORMER_STUDENT') {
    if (decision?.student !== 'READMIT' && decision?.student !== 'SKIP') return false
  } else if (row.action === 'HOMONYM') {
    if (decision?.student !== 'CREATE' && decision?.student !== 'SKIP') return false
  }

  // Si la ligne est ignorée, inutile d'exiger une décision sur le tuteur
  if (decision?.student === 'SKIP') return true

  if (row.guardianMatch?.kind === 'CONFIRM') {
    if (decision?.guardian !== 'REUSE' && decision?.guardian !== 'NEW') return false
  }
  return true
}

/** Calcule les compteurs de l'étape Vérification (créations, réadmissions, décisions en attente, erreurs). */
export function summarizePreviewState(
  rows: readonly PreviewRowSummary[],
  decisions: Record<string, RowDecision>,
) {
  let createCount = 0
  let readmitCount = 0
  let skippedCount = 0
  let decideCount = 0
  let unresolvedCount = 0
  let errorCount = 0

  for (const row of rows) {
    if (row.action === 'ERROR') {
      errorCount++
      continue
    }
    const decision = decisions[String(row.rowNumber)]
    if (rowNeedsDecision(row)) decideCount++
    if (!isRowDecisionComplete(row, decision)) {
      unresolvedCount++
      continue
    }
    if (decision?.student === 'SKIP') {
      skippedCount++
    } else if (row.action === 'FORMER_STUDENT' && decision?.student === 'READMIT') {
      readmitCount++
    } else {
      createCount++
    }
  }

  const applicableCount = createCount + readmitCount
  return {
    totalCount: rows.length,
    createCount,
    readmitCount,
    skippedCount,
    decideCount,
    unresolvedCount,
    errorCount,
    applicableCount,
    canConfirm: unresolvedCount === 0 && applicableCount > 0,
  }
}

export function matchesPreviewFilter(row: PreviewRowSummary, filter: PreviewFilter): boolean {
  if (filter === 'ALL') return true
  if (filter === 'ERROR') return row.action === 'ERROR'
  if (filter === 'DECIDE') return rowNeedsDecision(row)
  return row.action === 'CREATE' && row.guardianMatch?.kind !== 'CONFIRM'
}
