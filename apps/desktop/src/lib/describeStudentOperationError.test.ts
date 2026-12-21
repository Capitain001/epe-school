import { describe, expect, test } from 'bun:test'
import { STUDENT_OPERATION_ERROR_CODES } from '@epe/types'
import { describeStudentOperationError, formatStudentOperationError } from './describeStudentOperationError'
import { NOTHING_WRITTEN, STUDENT_ERROR_MESSAGES } from './studentErrorMessages'

describe('describeStudentOperationError', () => {
  test('chaque code du catalogue donne une phrase, une action, et dit que rien n’a été modifié', () => {
    expect(Object.keys(STUDENT_ERROR_MESSAGES).sort()).toEqual([...STUDENT_OPERATION_ERROR_CODES].sort())
    for (const code of STUDENT_OPERATION_ERROR_CODES) {
      const text = describeStudentOperationError({ error: 'texte serveur', code })
      expect(text.message.length).toBeGreaterThan(NOTHING_WRITTEN.length)
      expect(text.message.endsWith(NOTHING_WRITTEN)).toBe(true)
      expect(text.message).not.toContain('texte serveur')
      expect(text.action).toBeTruthy()
      expect(text.written).toBe(false)
      expect(text.reference).toBeNull()
    }
  })

  test('phrases du plan : élève sorti, déjà inscrit, classe pleine avec effectif', () => {
    expect(describeStudentOperationError({ error: 'x', code: 'ENROLLMENT_STUDENT_INACTIVE' }).message).toBe(
      'Cet élève est sorti de l’école et ne peut pas être inscrit. Rien n’a été modifié.',
    )
    expect(describeStudentOperationError({ error: 'x', code: 'ENROLLMENT_ALREADY_ENROLLED_IN_YEAR' }).action).toBe(
      'Retirez-le de la sélection, ou changez-le de classe.',
    )
    expect(describeStudentOperationError({ error: 'x', code: 'ENROLLMENT_CLASSROOM_FULL', params: { maxStudents: 30 } }).message).toContain(
      'Cette classe accepte 30 élèves et elle est pleine.',
    )
    expect(describeStudentOperationError({ error: 'x', code: 'ENROLLMENT_CLASSROOM_FULL', params: { maxStudents: 1 } }).message).toContain('1 élève et')
    expect(describeStudentOperationError({ error: 'x', code: 'ENROLLMENT_CLASSROOM_FULL' }).message).toContain('effectif maximum')
  })

  test('paramètres : lignes en erreur au singulier et au pluriel, détail de validation', () => {
    expect(describeStudentOperationError({ error: 'x', code: 'IMPORT_ERROR_ROWS_BLOCK', params: { count: 1 } }).message).toContain('1 ligne en erreur bloque l’import.')
    expect(describeStudentOperationError({ error: 'x', code: 'IMPORT_ERROR_ROWS_BLOCK', params: { count: 3 } }).message).toContain('3 lignes en erreur bloquent l’import.')
    expect(describeStudentOperationError({ error: 'x', code: 'VALIDATION_FAILED', params: { detail: 'Lieu de naissance trop long (120 max)' } }).message).toContain(
      'Une information est refusée : Lieu de naissance trop long (120 max).',
    )
    expect(describeStudentOperationError({ error: 'x', code: 'VALIDATION_FAILED' }).message).toContain('Une information saisie est invalide.')
  })

  test('action non migrée (code générique ou absent) : texte du serveur conservé, écriture inconnue', () => {
    for (const code of ['CONFLICT', 'NOT_FOUND', 'FORBIDDEN', undefined]) {
      expect(describeStudentOperationError({ error: 'Salle déjà occupée.', code })).toEqual({
        message: 'Salle déjà occupée.',
        action: null,
        written: null,
        reference: null,
      })
    }
  })

  test('code inconnu ou SERVER : erreur imprévue avec code de référence, sans texte technique', () => {
    const unknown = describeStudentOperationError({ error: 'ECONNRESET db-01', code: 'NOUVEAU_CODE' })
    expect(unknown.message).toBe('Quelque chose s’est mal passé de notre côté. Rien n’a été modifié.')
    expect(unknown.reference).toBe('NOUVEAU_CODE')
    expect(formatStudentOperationError(unknown)).toContain('Code : NOUVEAU_CODE.')
    expect(formatStudentOperationError(unknown)).not.toContain('ECONNRESET')

    const server = describeStudentOperationError({ error: 'Erreur interne — réessayez.', code: 'SERVER' })
    expect(server.reference).toBe('SERVER')
    expect(server.message).not.toContain('Erreur interne')

    expect(describeStudentOperationError({}).reference).toBe('SANS-CODE')
  })

  test('le serveur peut déclarer qu’une écriture a abouti : le message ne dit plus « rien »', () => {
    const text = describeStudentOperationError({ error: 'x', code: 'SERVER', params: { written: true } })
    expect(text.written).toBe(true)
    expect(text.message).toContain('enregistrée')
    expect(text.message).not.toContain(NOTHING_WRITTEN)
  })

  test('formatage sur une ligne : phrase, action, puis code seulement s’il y en a un', () => {
    const known = formatStudentOperationError(describeStudentOperationError({ error: 'x', code: 'ENROLLMENT_SAME_CLASSROOM' }))
    expect(known).toBe('Cet élève est déjà dans cette classe. Rien n’a été modifié. Choisissez une autre classe.')
  })

  test('passage d’année : élèves sans classe cible au singulier et au pluriel', () => {
    expect(describeStudentOperationError({ error: 'x', code: 'PROMOTION_MISSING_TARGETS', params: { count: 1 } }).message).toContain('1 élève n’a pas de classe cible.')
    expect(describeStudentOperationError({ error: 'x', code: 'PROMOTION_MISSING_TARGETS', params: { count: 4 } }).message).toContain('4 élèves n’ont pas de classe cible.')
  })

  test('import Phase 1 : plafond, aperçu périmé et décisions manquantes', () => {
    expect(describeStudentOperationError({ error: 'x', code: 'IMPORT_TOO_MANY_ROWS', params: { count: 620, max: 500 } }).message).toContain(
      'Ce fichier contient 620 lignes ; l’import est limité à 500 élèves à la fois.',
    )
    expect(describeStudentOperationError({ error: 'x', code: 'IMPORT_STALE_PREVIEW' }).action).toContain('Relancez la vérification')
    expect(describeStudentOperationError({ error: 'x', code: 'IMPORT_UNRESOLVED_DECISIONS', params: { count: 2 } }).message).toContain(
      '2 lignes demandent encore votre choix',
    )
  })

  test('inscription en lot Phase 2 : sélection vide, plafond et refus/dépassement', () => {
    expect(describeStudentOperationError({ error: 'x', code: 'BULK_ENROLLMENT_EMPTY' }).message).toContain('Aucun élève')
    expect(describeStudentOperationError({ error: 'x', code: 'BULK_ENROLLMENT_TOO_MANY', params: { count: 520, max: 500 } }).message).toContain('520 élèves')
    expect(describeStudentOperationError({ error: 'x', code: 'BULK_ENROLLMENT_REFUSED', params: { overflowCount: 3, refusedCount: 3 } }).message).toContain('3 élèves en trop')
  })
})
