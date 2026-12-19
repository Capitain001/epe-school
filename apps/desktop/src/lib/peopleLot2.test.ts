import { describe, expect, test } from 'bun:test'
import { csvTemplateFor, parseCsvToRows } from './peopleLot2'

describe('peopleLot2 CSV', () => {
  test('parse le modèle CSV élèves (point-virgule)', () => {
    const rows = parseCsvToRows(csvTemplateFor('STUDENTS'))
    expect(rows).toEqual([
      { lastName: 'MENSAH', firstName: 'Ama', sex: 'F', dateOfBirth: '2014-05-12', birthPlace: 'Lomé' },
      { lastName: 'KODJO', firstName: 'Koffi', sex: 'M', dateOfBirth: '2013-09-20', birthPlace: 'Kara' },
    ])
  })

  test('mappe les en-têtes français, virgules, guillemets et BOM UTF-8', () => {
    const csv = '\uFEFFNom,Prénom,Sexe,"Date de naissance","Lieu de naissance"\r\n"D\'ALMEIDA",Afi,F,2015-01-10,"Lomé, Togo"\r\n'
    const rows = parseCsvToRows(csv)
    expect(rows).toEqual([
      { lastName: "D'ALMEIDA", firstName: 'Afi', sex: 'F', dateOfBirth: '2015-01-10', birthPlace: 'Lomé, Togo' },
    ])
  })

  test('retourne une liste vide si aucune ligne de données', () => {
    expect(parseCsvToRows('lastName;firstName\n')).toEqual([])
    expect(parseCsvToRows('')).toEqual([])
  })
})
