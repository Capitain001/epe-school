// Fichier unique des messages d'erreur des opérations sur les élèves (import, inscription, dossier).
// Une entrée par code stable de `@epe/types` : le type `Record` impose qu'aucun code ne reste sans phrase.
// Phrases du plan ELEVE (« Erreurs lisibles par l'utilisateur ») ; point de départ : ENROLLMENT_REFUSAL_MESSAGE du serveur.
import type { RpcErrorParams, StudentOperationErrorCode } from '@epe/types'

export type ErrorEntry = {
  /** Ce qui s'est passé, et pourquoi. Sans la mention « rien n'a été modifié » : elle est ajoutée selon `written`. */
  message: (params: RpcErrorParams) => string
  /** Quoi faire maintenant. */
  action: string
}

const count = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null)
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null)
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)

export const STUDENT_ERROR_MESSAGES: Record<StudentOperationErrorCode, ErrorEntry> = {
  ENROLLMENT_STUDENT_INACTIVE: {
    message: () => 'Cet élève est sorti de l’école et ne peut pas être inscrit.',
    action: 'Retirez-le de la sélection, ou réadmettez-le d’abord.',
  },
  ENROLLMENT_ALREADY_ENROLLED_IN_YEAR: {
    message: () => 'Cet élève est déjà inscrit dans une classe cette année.',
    action: 'Retirez-le de la sélection, ou changez-le de classe.',
  },
  ENROLLMENT_SAME_CLASSROOM: {
    message: () => 'Cet élève est déjà dans cette classe.',
    action: 'Choisissez une autre classe.',
  },
  ENROLLMENT_YEAR_MISMATCH: {
    message: () => 'Le changement de classe se fait dans la même année scolaire.',
    action: 'Choisissez une classe de l’année où l’élève est inscrit.',
  },
  ENROLLMENT_CLASSROOM_FULL: {
    message: ({ maxStudents }) => {
      const max = count(maxStudents)
      return max === null
        ? 'Cette classe a atteint son effectif maximum.'
        : `Cette classe accepte ${max} ${plural(max, 'élève', 'élèves')} et elle est pleine.`
    },
    action: 'Choisissez une autre classe, ou augmentez l’effectif maximum de celle-ci.',
  },
  STUDENT_NOT_FOUND: {
    message: () => 'Ce dossier élève est introuvable dans cette école.',
    action: 'Actualisez la liste : le dossier a peut-être été supprimé.',
  },
  CLASSROOM_NOT_FOUND: {
    message: () => 'Cette classe est introuvable dans cette école.',
    action: 'Actualisez la liste des classes, puis choisissez-en une autre.',
  },
  ENROLLMENT_NOT_FOUND: {
    message: () => 'Cet élève n’a pas d’inscription en cours.',
    action: 'Actualisez la liste, puis recommencez.',
  },
  IMPORT_BATCH_NOT_FOUND: {
    message: () => 'Ce lot d’import est introuvable.',
    action: 'Envoyez à nouveau le fichier.',
  },
  IMPORT_BATCH_ALREADY_PROCESSED: {
    message: () => 'Ce lot d’import a déjà été appliqué ou annulé.',
    action: 'Actualisez l’écran d’import, ou envoyez à nouveau le fichier.',
  },
  IMPORT_BATCH_NOT_PREVIEW: {
    message: () => 'Seul un lot en prévisualisation peut être annulé, et celui-ci a déjà été traité.',
    action: 'Actualisez l’écran d’import.',
  },
  IMPORT_NO_VALID_ROWS: {
    message: () => 'Aucune ligne valide à importer dans ce fichier.',
    action: 'Corrigez les lignes en erreur dans le fichier, puis envoyez-le à nouveau.',
  },
  IMPORT_ERROR_ROWS_BLOCK: {
    message: ({ count: rows }) => {
      const n = count(rows)
      return n === null ? 'Des lignes en erreur bloquent l’import.' : `${n} ${plural(n, 'ligne en erreur bloque', 'lignes en erreur bloquent')} l’import.`
    },
    action: 'Corrigez le fichier, ou choisissez d’ignorer les lignes en erreur.',
  },
  VALIDATION_FAILED: {
    message: ({ detail }) => {
      const reason = text(detail)
      return reason ? `Une information est refusée : ${reason.replace(/[.\s]+$/, '')}.` : 'Une information saisie est invalide.'
    },
    action: 'Corrigez le champ concerné, puis recommencez.',
  },
}

/** Erreur imprévue : jamais de détail technique, seulement un code de référence à communiquer. */
export const UNEXPECTED_ERROR: ErrorEntry = {
  message: () => 'Quelque chose s’est mal passé de notre côté.',
  action: 'Réessayez ; si le problème continue, communiquez le code ci-dessous.',
}

export const NOTHING_WRITTEN = 'Rien n’a été modifié.'
export const SOMETHING_WRITTEN = 'Une partie des changements a peut-être été enregistrée : vérifiez avant de recommencer.'
