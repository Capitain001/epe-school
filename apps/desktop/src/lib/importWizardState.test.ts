import { describe, expect, test } from 'bun:test'
import {
  matchesPreviewFilter,
  partitionImportBatches,
  summarizePreviewState,
  type PreviewRowSummary,
} from './importWizardState'

describe('importWizardState', () => {
  test('sépare strictement les brouillons PREVIEW de l’historique terminé', () => {
    const batches = [
      { id: 'b-active', status: 'PREVIEW', kind: 'STUDENTS' },
      { id: 'b-orphan', status: 'PREVIEW', kind: 'STUDENTS' },
      { id: 'b-teacher-draft', status: 'PREVIEW', kind: 'TEACHERS' },
      { id: 'b-applied', status: 'APPLIED', kind: 'STUDENTS' },
      { id: 'b-canceled', status: 'CANCELED', kind: 'GUARDIANS' },
    ]
    const { orphanStudentDrafts, completedHistory } = partitionImportBatches(batches, 'b-active')
    expect(orphanStudentDrafts.map((b) => b.id)).toEqual(['b-orphan'])
    expect(completedHistory.map((b) => b.id)).toEqual(['b-applied', 'b-canceled'])
  })

  test('bloque la confirmation tant qu’une ligne ancien élève, homonyme ou tuteur proche n’est pas tranchée', () => {
    const rows: PreviewRowSummary[] = [
      { rowNumber: 1, action: 'CREATE', guardianMatch: null },
      { rowNumber: 2, action: 'FORMER_STUDENT', guardianMatch: null },
      { rowNumber: 3, action: 'HOMONYM', guardianMatch: { kind: 'CONFIRM' } },
      { rowNumber: 4, action: 'ERROR', guardianMatch: null },
    ]

    const initial = summarizePreviewState(rows, {})
    expect(initial.unresolvedCount).toBe(2)
    expect(initial.canConfirm).toBe(false)
    expect(initial.decideCount).toBe(2)
    expect(initial.errorCount).toBe(1)

    // Si l'homonyme (ligne 3) est ignoré, pas besoin de décider pour son tuteur
    const resolved = summarizePreviewState(rows, {
      '2': { student: 'READMIT' },
      '3': { student: 'SKIP' },
    })
    expect(resolved.unresolvedCount).toBe(0)
    expect(resolved.createCount).toBe(1)
    expect(resolved.readmitCount).toBe(1)
    expect(resolved.skippedCount).toBe(1)
    expect(resolved.applicableCount).toBe(2)
    expect(resolved.canConfirm).toBe(true)

    // Si l'homonyme est créé mais que le tuteur proche reste sans choix → bloqué
    const missingGuardian = summarizePreviewState(rows, {
      '2': { student: 'READMIT' },
      '3': { student: 'CREATE' },
    })
    expect(missingGuardian.unresolvedCount).toBe(1)
    expect(missingGuardian.canConfirm).toBe(false)
  })

  test('désactive la confirmation si 0 ligne est applicable (ex. réimport tout en doublon)', () => {
    const rows: PreviewRowSummary[] = [
      { rowNumber: 1, action: 'ERROR', guardianMatch: null },
      { rowNumber: 2, action: 'ERROR', guardianMatch: null },
    ]
    const summary = summarizePreviewState(rows, {})
    expect(summary.unresolvedCount).toBe(0)
    expect(summary.applicableCount).toBe(0)
    expect(summary.canConfirm).toBe(false)
  })

  test('filtres de l’aperçu : ALL, CREATE, DECIDE, ERROR', () => {
    const createRow: PreviewRowSummary = { rowNumber: 1, action: 'CREATE', guardianMatch: null }
    const guardianConfirmRow: PreviewRowSummary = { rowNumber: 2, action: 'CREATE', guardianMatch: { kind: 'CONFIRM' } }
    const errorRow: PreviewRowSummary = { rowNumber: 3, action: 'ERROR', guardianMatch: null }

    expect(matchesPreviewFilter(createRow, 'CREATE')).toBe(true)
    expect(matchesPreviewFilter(guardianConfirmRow, 'CREATE')).toBe(false)
    expect(matchesPreviewFilter(guardianConfirmRow, 'DECIDE')).toBe(true)
    expect(matchesPreviewFilter(errorRow, 'ERROR')).toBe(true)
  })
})
