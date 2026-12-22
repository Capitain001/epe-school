import { describe, expect, test } from 'bun:test'
import {
  countProvidedDocuments,
  hasEmergencyContact,
  MOVEMENT_TYPE_LABEL,
  sortGuardiansForDisplay,
  splitCurrentAndPastEnrollments,
} from './studentProfileView'

describe('studentProfileView', () => {
  test('compte les pièces fournies sur 5', () => {
    expect(countProvidedDocuments(null)).toEqual({ provided: 0, total: 5 })
    expect(
      countProvidedDocuments({ birthCertificate: true, vaccination: true, photo: true }),
    ).toEqual({ provided: 3, total: 5 })
  })

  test('détecte la présence ou absence de contact d’urgence', () => {
    expect(hasEmergencyContact([])).toBe(false)
    expect(hasEmergencyContact([{ emergencyOrder: null }])).toBe(false)
    expect(hasEmergencyContact([{ emergencyOrder: null }, { emergencyOrder: 1 }])).toBe(true)
  })

  test('trie les tuteurs : principal, puis ordre d’urgence croissant, puis nom', () => {
    const sorted = sortGuardiansForDisplay([
      { isPrimary: false, emergencyOrder: 2, guardian: { user: { lastName: 'Kodjo', firstName: 'Afi' } } },
      { isPrimary: false, emergencyOrder: null, guardian: { user: { lastName: 'Agbo', firstName: 'Kossi' } } },
      { isPrimary: true, emergencyOrder: null, guardian: { user: { lastName: 'Mensah', firstName: 'Kofi' } } },
      { isPrimary: false, emergencyOrder: 1, guardian: { user: { lastName: 'Sossou', firstName: 'Yao' } } },
    ])
    expect(sorted.map((g) => g.guardian.user.lastName)).toEqual(['Mensah', 'Sossou', 'Kodjo', 'Agbo'])
  })

  test('sépare inscription en cours et historique passé', () => {
    const { current, history } = splitCurrentAndPastEnrollments([
      { id: 'e2', status: 'ACTIVE', leftAt: null },
      { id: 'e1', status: 'TRANSFERRED', leftAt: '2026-01-15' },
      { id: 'e0', status: 'COMPLETED', leftAt: '2025-07-10' },
    ])
    expect(current?.id).toBe('e2')
    expect(history.map((e) => e.id)).toEqual(['e1', 'e0'])
    expect(MOVEMENT_TYPE_LABEL.READMISSION).toBe('Réadmission')
  })
})
