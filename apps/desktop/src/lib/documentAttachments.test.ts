import { describe, expect, test } from 'bun:test'
import { DOCUMENT_MAX_BYTES } from '@epe/types'
import {
  buildDocumentDownloadPath,
  buildDocumentUploadFields,
  buildDocumentUploadPath,
  downloadFileName,
  formatDocumentSize,
  validateDocumentFileBeforeUpload,
  groupDocumentsByTitle,
} from './documentAttachments'

describe('pièces jointes : règles pures', () => {
  test('taille lisible', () => {
    expect(formatDocumentSize(850)).toBe('850 o')
    expect(formatDocumentSize(12 * 1024).replace(/\s/g, ' ')).toBe('12 Ko')
    expect(formatDocumentSize(1.5 * 1024 * 1024).replace(/\s/g, ' ')).toBe('1,5 Mo')
  })

  test('contrôle avant envoi : vide, trop lourd, format', () => {
    expect(validateDocumentFileBeforeUpload({ name: 'pv.pdf', size: 0 })).toContain('vide')
    expect(validateDocumentFileBeforeUpload({ name: 'pv.pdf', size: DOCUMENT_MAX_BYTES + 1 })).toContain('dépasse')
    expect(validateDocumentFileBeforeUpload({ name: 'virus.exe', size: 10 })).toContain('Format')
    expect(validateDocumentFileBeforeUpload({ name: 'sans-extension', size: 10 })).toContain('Format')
    expect(validateDocumentFileBeforeUpload({ name: 'PV.PDF', size: DOCUMENT_MAX_BYTES })).toBeNull()
    expect(validateDocumentFileBeforeUpload({ name: 'photo.jpeg', size: 10 })).toBeNull()
    expect(validateDocumentFileBeforeUpload({ name: 'lettre.docx', size: 10 })).toBeNull()
  })

  test('adresses : sans double slash, identifiant encodé', () => {
    expect(buildDocumentUploadPath('http://192.168.1.10:3000/')).toBe('http://192.168.1.10:3000/api/documents')
    expect(buildDocumentDownloadPath('http://hub:3000', 'abc-123')).toBe('http://hub:3000/api/documents/abc-123')
    expect(buildDocumentDownloadPath('http://hub:3000', '../x')).toBe('http://hub:3000/api/documents/..%2Fx')
  })

  test('champs d’envoi et nom de fichier proposé', () => {
    expect(buildDocumentUploadFields('STUDENT', 'id-1', 'MEDICAL')).toEqual({ resourceType: 'STUDENT', resourceId: 'id-1', type: 'MEDICAL' })
    expect(downloadFileName('PV: conseil/3e "A".pdf')).toBe('PV conseil 3e A .pdf')
    expect(downloadFileName('///')).toBe('document')
  })
})

test('groupDocumentsByTitle : sans titre d’abord, casse ignorée', () => {
  const groups = groupDocumentsByTitle([{ title: 'Notes' }, { title: null }, { title: 'Identité' }, { title: 'notes' }])
  expect(groups.map((group) => [group.title, group.rows.length])).toEqual([[null, 1], ['Identité', 1], ['Notes', 2]])
})
