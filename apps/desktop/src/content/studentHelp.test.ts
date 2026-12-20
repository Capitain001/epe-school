import { describe, expect, test } from 'bun:test'
import { findIncompleteHelpEntries, getHelpEntry } from '@epe/ui'
import { STUDENT_HELP } from './studentHelp'

describe('contenu d’aide élèves', () => {
  test('chaque entrée a un titre, un résumé et des paragraphes', () => {
    expect(findIncompleteHelpEntries(STUDENT_HELP)).toEqual([])
  })
  test('les clés se lisent par getHelpEntry ; une clé inconnue ne plante pas', () => {
    expect(getHelpEntry(STUDENT_HELP, 'student.status')?.title).toBe('Statut de l’élève')
    expect(getHelpEntry(STUDENT_HELP, 'student.inconnu')).toBeNull()
  })
  test('le résumé du lieu de naissance cite la longueur réellement acceptée', () => {
    expect(STUDENT_HELP['student.birthPlace'].short).toContain('120')
  })
})
