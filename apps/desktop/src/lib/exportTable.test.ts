import { describe, expect, test } from 'bun:test'
import { buildCsvContent, escapeCsvCell } from './exportTable'

describe('exportTable (Lot 4.2.c)', () => {
  test('échappe les guillemets, points-virgules et retours à la ligne (RFC 4180)', () => {
    expect(escapeCsvCell('Dupont; Jean')).toBe('"Dupont; Jean"')
    expect(escapeCsvCell('Dit "bonjour"')).toBe('"Dit ""bonjour"""')
    expect(escapeCsvCell('Ligne 1\nLigne 2')).toBe('"Ligne 1\nLigne 2"')
    expect(escapeCsvCell(null)).toBe('')
    expect(escapeCsvCell(15.5)).toBe('15.5')
  })

  test('neutralise les injections de formules (= + - @) même précédées d’espaces ou tabulations', () => {
    expect(escapeCsvCell('=SUM(A1:A10)')).toBe("'=SUM(A1:A10)")
    expect(escapeCsvCell('+2+3')).toBe("'+2+3")
    expect(escapeCsvCell('-cmd|calc')).toBe("'-cmd|calc")
    expect(escapeCsvCell('@SUM(1,2)')).toBe("'@SUM(1,2)")
    expect(escapeCsvCell('  =HYPERLINK("http://evil")')).toBe(`"'  =HYPERLINK(""http://evil"")"`)
    expect(escapeCsvCell('\t=1+1')).toBe("'\t=1+1")
  })

  test('produit un CSV UTF-8 avec BOM, séparateur ; et fins de ligne CRLF', () => {
    const csv = buildCsvContent(
      ['Matricule', 'Élève', 'Note'],
      [
        ['M001', 'MENSAH Kofi', 16.5],
        ['M002', '=HACK', 'ABS'],
      ],
    )
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toBe("\uFEFFMatricule;Élève;Note\r\nM001;MENSAH Kofi;16.5\r\nM002;'=HACK;ABS\r\n")
  })
})
