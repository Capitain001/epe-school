import { describe, expect, test } from 'bun:test'
import {
  buildAssignmentsFromPreparedClassrooms,
  describeBulkPreviewSummary,
  describeSelectionCount,
  pruneSelection,
  toggleAllVisibleSelection,
  toggleStudentSelection,
} from './bulkEnrollmentSelection'

describe('bulkEnrollmentSelection', () => {
  test('sélection, tout sélectionner, désélectionner et conservation entre filtres', () => {
    let selected = new Set<string>()
    selected = toggleStudentSelection(selected, 's1')
    expect([...selected]).toEqual(['s1'])

    // Tout sélectionner sur le filtre courant (s1, s2, s3)
    selected = toggleAllVisibleSelection(selected, ['s1', 's2', 's3'])
    expect([...selected].sort()).toEqual(['s1', 's2', 's3'])

    // Changer de filtre vers [s4] et tout sélectionner conserve s1, s2, s3
    selected = toggleAllVisibleSelection(selected, ['s4'])
    expect([...selected].sort()).toEqual(['s1', 's2', 's3', 's4'])

    // Tout désélectionner sur [s1, s2] laisse s3 et s4
    selected = toggleAllVisibleSelection(selected, ['s1', 's2'])
    expect([...selected].sort()).toEqual(['s3', 's4'])

    expect(describeSelectionCount(1)).toBe('1 sélectionné')
    expect(describeSelectionCount(4)).toBe('4 sélectionnés')

    // Prune retire les élèves disparus
    selected = pruneSelection(selected, new Set(['s3']))
    expect([...selected]).toEqual(['s3'])
  })

  test('associe les classes préparées à l’import aux classes de l’année en cours', () => {
    const res = buildAssignmentsFromPreparedClassrooms(
      [
        { classroomName: ' 6e  A ', studentIds: ['s1', 's2'] },
        { classroomName: 'Inconnue', studentIds: ['s3'] },
      ],
      [{ id: 'c1', name: '6e A' }],
    )
    expect(res.assignments).toEqual([
      { studentId: 's1', classroomId: 'c1' },
      { studentId: 's2', classroomId: 'c1' },
    ])
    expect(res.unmatchedGroups).toEqual([{ classroomName: 'Inconnue', count: 1 }])
  })

  test('message bilan d’aperçu : succès, dépassement, refus', () => {
    expect(describeBulkPreviewSummary({ total: 15, accepted: 15, refused: 0, overflow: 0, canCommit: true }).tone).toBe('success')
    const over = describeBulkPreviewSummary({ total: 20, accepted: 15, refused: 5, overflow: 5, canCommit: false })
    expect(over.tone).toBe('danger')
    expect(over.text).toContain('5 élèves en trop')
  })
})
