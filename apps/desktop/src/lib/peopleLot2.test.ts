import { describe, expect, test } from 'bun:test'
import { csvTemplateFor, parseCsvToRows, parseRawCsvTable } from './peopleLot2'

describe('peopleLot2 CSV', () => {
  test('parse le modèle CSV élèves enrichi (matricule, classe, tuteur, fratrie)', () => {
    const rows = parseCsvToRows(csvTemplateFor('STUDENTS'))
    expect(rows.length).toBe(3)
    expect(rows[0]).toEqual({
      lastName: 'MENSAH',
      firstName: 'Ama',
      sex: 'F',
      dateOfBirth: '2014-05-12',
      birthPlace: 'Lomé',
      classroomName: '6e A',
      guardianLastName: 'MENSAH',
      guardianFirstName: 'Kossi',
      guardianPhone: '90112233',
      guardianRelationship: 'Père',
    })
    expect(rows[1]?.matricule).toBe('2025-0042')
  })

  test('mappe les en-têtes français, virgules, guillemets et BOM UTF-8', () => {
    const csv = '\uFEFFNom,Prénom,Sexe,"Date de naissance","Lieu de naissance"\r\n"D\'ALMEIDA",Afi,F,2015-01-10,"Lomé, Togo"\r\n'
    const rows = parseCsvToRows(csv)
    expect(rows).toEqual([
      { lastName: "D'ALMEIDA", firstName: 'Afi', sex: 'F', dateOfBirth: '2015-01-10', birthPlace: 'Lomé, Togo' },
    ])
  })

  test('parseRawCsvTable conserve les en-têtes bruts y compris inconnus', () => {
    const table = parseRawCsvTable('Nom;Prénom;ColonneInconnue\nMENSAH;Ama;Valeur\n')
    expect(table.headers).toEqual(['Nom', 'Prénom', 'ColonneInconnue'])
    expect(table.rows).toEqual([['MENSAH', 'Ama', 'Valeur']])
  })

  test('retourne une liste vide si aucune ligne de données', () => {
    expect(parseCsvToRows('lastName;firstName\n')).toEqual([])
    expect(parseCsvToRows('')).toEqual([])
  })
})
