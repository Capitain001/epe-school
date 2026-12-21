import { describe, expect, test } from 'bun:test'
import { buildImportExampleTable } from './importExampleTable'
import { csvTemplateFor } from './peopleLot2'

describe('buildImportExampleTable', () => {
  test('construit les colonnes et lignes depuis le modèle CSV élèves (source unique)', () => {
    const table = buildImportExampleTable(csvTemplateFor('STUDENTS'))
    expect(table.columns.length).toBeGreaterThanOrEqual(8)
    expect(table.rows.length).toBe(3)
    expect(table.columns[0]).toEqual({ header: 'Nom', required: true })
    expect(table.columns[1]).toEqual({ header: 'Prénom', required: true })
    expect(table.columns.some((c) => c.header === 'Classe' && !c.required)).toBe(true)
    expect(table.columns.some((c) => c.header === 'Matricule' && !c.required)).toBe(true)
  })

  test('modèle à une ligne sans données ou vide', () => {
    expect(buildImportExampleTable('')).toEqual({ columns: [], rows: [] })
    const headerOnly = buildImportExampleTable('Nom;Prénom;Classe\n')
    expect(headerOnly.columns).toEqual([
      { header: 'Nom', required: true },
      { header: 'Prénom', required: true },
      { header: 'Classe', required: false },
    ])
    expect(headerOnly.rows).toEqual([])
  })
})
