import { describe, expect, test } from 'bun:test'
import { analyzeColumnMapping, applyColumnMapping, buildColumnMapping } from './columnMapping'

describe('columnMapping', () => {
  test('reconnaît les alias FR/EN et autorise le passage', () => {
    const entries = buildColumnMapping(['Nom', 'Prénom', 'Matricule', 'Classe', 'Téléphone tuteur', 'Lien tuteur'])
    const analysis = analyzeColumnMapping(entries)
    expect(analysis.canProceed).toBe(true)
    expect(analysis.unrecognizedHeaders).toEqual([])
    expect(analysis.missingRequired).toEqual([])
    expect(entries.map((e) => e.target)).toEqual([
      'lastName',
      'firstName',
      'matricule',
      'classroomName',
      'guardianPhone',
      'guardianRelationship',
    ])
  })

  test('signale explicitement une colonne inconnue (ex. Profession de modele-guardians.csv)', () => {
    const entries = buildColumnMapping(['lastName', 'firstName', 'occupation'])
    const analysis = analyzeColumnMapping(entries)
    expect(analysis.unrecognizedHeaders).toEqual(['occupation'])
    expect(entries[2]?.target).toBe('__ignore__')
    expect(entries[2]?.unrecognized).toBe(true)
  })

  test('bloque si Nom ou Prénom manque, ou si un champ cible est mappé deux fois', () => {
    const missing = analyzeColumnMapping(buildColumnMapping(['Nom', 'Classe']))
    expect(missing.canProceed).toBe(false)
    expect(missing.missingRequired).toEqual(['firstName'])

    const dupEntries = buildColumnMapping(['Nom', 'Prénom', 'Autre']).map((e, i) =>
      i === 2 ? { ...e, target: 'lastName' as const } : e,
    )
    const dup = analyzeColumnMapping(dupEntries)
    expect(dup.canProceed).toBe(false)
    expect(dup.duplicateTargets).toEqual(['lastName'])
  })

  test('applique le mapping confirmé en ignorant les colonnes __ignore__', () => {
    const entries = buildColumnMapping(['Nom', 'Prénom', 'Profession', 'Classe'])
    const mapped = applyColumnMapping(
      [
        ['MENSAH', 'Ama', 'Commerçant', '6e A'],
        ['', '', '', ''],
      ],
      entries,
    )
    expect(mapped).toEqual([{ lastName: 'MENSAH', firstName: 'Ama', classroomName: '6e A' }])
  })
})
