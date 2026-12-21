// Règles pures de sélection multiple et d'enchaînement vers l'inscription en lot (Lot 4).

export type BulkMovementType =
  | 'NEW_ENROLLMENT'
  | 'RE_ENROLLMENT'
  | 'TRANSFER_IN'
  | 'READMISSION'
  | 'REPEAT'

export const BULK_MOVEMENT_OPTIONS: { value: BulkMovementType; label: string }[] = [
  { value: 'NEW_ENROLLMENT', label: 'Nouvelle inscription' },
  { value: 'RE_ENROLLMENT', label: 'Réinscription annuelle' },
  { value: 'TRANSFER_IN', label: 'Transfert entrant' },
  { value: 'READMISSION', label: 'Réadmission' },
  { value: 'REPEAT', label: 'Redoublement' },
]

export function toggleStudentSelection(selected: ReadonlySet<string>, studentId: string): Set<string> {
  const next = new Set(selected)
  if (next.has(studentId)) next.delete(studentId)
  else next.add(studentId)
  return next
}

export function toggleAllVisibleSelection(
  selected: ReadonlySet<string>,
  visibleIds: readonly string[],
): Set<string> {
  const next = new Set(selected)
  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => next.has(id))
  if (allSelected) {
    for (const id of visibleIds) next.delete(id)
  } else {
    for (const id of visibleIds) next.add(id)
  }
  return next
}

export function pruneSelection(selected: ReadonlySet<string>, validIds: ReadonlySet<string>): Set<string> {
  const next = new Set<string>()
  for (const id of selected) {
    if (validIds.has(id)) next.add(id)
  }
  return next
}

export function describeSelectionCount(count: number): string {
  return count <= 1 ? `${count} sélectionné` : `${count} sélectionnés`
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ')
}

export type PreparedImportClassroom = {
  classroomName: string
  studentIds: string[]
}

/** Relie les groupes `classroomName` préparés à l'import aux identifiants de classes de l'année en cours. */
export function buildAssignmentsFromPreparedClassrooms(
  prepared: readonly PreparedImportClassroom[],
  classrooms: readonly { id: string; name: string }[],
): {
  assignments: { studentId: string; classroomId: string }[]
  unmatchedGroups: { classroomName: string; count: number }[]
} {
  const byName = new Map<string, string>()
  for (const c of classrooms) {
    byName.set(normalizeName(c.name), c.id)
  }

  const assignments: { studentId: string; classroomId: string }[] = []
  const unmatchedGroups: { classroomName: string; count: number }[] = []

  for (const group of prepared) {
    const classroomId = byName.get(normalizeName(group.classroomName))
    if (!classroomId) {
      unmatchedGroups.push({ classroomName: group.classroomName, count: group.studentIds.length })
      continue
    }
    for (const studentId of group.studentIds) {
      assignments.push({ studentId, classroomId })
    }
  }

  return { assignments, unmatchedGroups }
}

export function describeBulkPreviewSummary(counts: {
  total: number
  accepted: number
  refused: number
  overflow: number
  canCommit: boolean
}): { tone: 'success' | 'warning' | 'danger'; text: string } {
  if (counts.overflow > 0) {
    return {
      tone: 'danger',
      text: `Effectif dépassé : ${counts.overflow} élève${counts.overflow > 1 ? 's' : ''} en trop sur ${counts.total}. Retirez-les ou choisissez une autre classe.`,
    }
  }
  if (counts.refused > 0) {
    return {
      tone: 'danger',
      text: `${counts.refused} élève${counts.refused > 1 ? 's refusés' : ' refusé'} sur ${counts.total}. Retirez les lignes en refus pour pouvoir inscrire tout le lot.`,
    }
  }
  if (counts.accepted === 0) {
    return {
      tone: 'warning',
      text: 'Aucun élève à inscrire.',
    }
  }
  return {
    tone: 'success',
    text: `${counts.accepted} élève${counts.accepted > 1 ? 's prêts' : ' prêt'} à être inscrit${counts.accepted > 1 ? 's' : ''} — aucun refus.`,
  }
}
