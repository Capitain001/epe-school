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
  BULK_ENROLLMENT_EMPTY: {
    message: () => 'Aucun élève n’est sélectionné pour l’inscription.',
    action: 'Sélectionnez au moins un élève avant de confirmer.',
  },
  BULK_ENROLLMENT_TOO_MANY: {
    message: ({ count: total, max }) => {
      const n = count(total)
      const limit = count(max) ?? 500
      return n === null
        ? `L’inscription en lot est limitée à ${limit} élèves à la fois.`
        : `Vous avez sélectionné ${n} élèves ; le plafond par lot est de ${limit}.`
    },
    action: 'Réduisez la sélection et répétez l’opération en plusieurs lots.',
  },
  BULK_ENROLLMENT_REFUSED: {
    message: ({ overflowCount, refusedCount }) => {
      const over = count(overflowCount) ?? 0
      const refused = count(refusedCount) ?? 0
      if (over > 0) {
        return `Effectif dépassé : il y a ${over} ${plural(over, 'élève', 'élèves')} en trop pour les places restantes.`
      }
      if (refused > 0) {
        return `${refused} ${plural(refused, 'élève ne peut', 'élèves ne peuvent')} pas être inscrit${plural(refused, '', 's')} dans cette sélection.`
      }
      return 'Un ou plusieurs élèves de la sélection ne peuvent pas être inscrits.'
    },
    action: 'Consultez les motifs dans l’aperçu et ajustez la sélection ou la classe.',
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
  GUARDIAN_LINK_NOT_FOUND: {
    message: () => 'Ce lien entre l’élève et son tuteur est introuvable.',
    action: 'Actualisez la fiche de l’élève, puis recommencez.',
  },
  APPLICANT_NOT_FOUND: {
    message: () => 'Cette candidature est introuvable dans cette école.',
    action: 'Actualisez la liste des candidatures, puis recommencez.',
  },
  ACADEMIC_YEAR_NOT_FOUND: {
    message: () => 'Cette année scolaire est introuvable.',
    action: 'Vérifiez l’année choisie dans l’écran Année scolaire.',
  },
  ADMISSION_CLASSROOM_YEAR_MISMATCH: {
    message: () => 'La classe choisie n’appartient pas à l’année scolaire de la candidature.',
    action: 'Choisissez une classe de la même année que la candidature.',
  },
  PROMOTION_SAME_YEAR: {
    message: () => 'L’année cible doit être différente de l’année de la classe de départ.',
    action: 'Choisissez l’année suivante comme année cible.',
  },
  PROMOTION_TARGET_YEAR_MISMATCH: {
    message: () => 'Une classe cible n’appartient pas à l’année cible.',
    action: 'Choisissez des classes cibles de l’année cible.',
  },
  PROMOTION_REPEAT_LEVEL_MISMATCH: {
    message: () => 'La classe de redoublement doit être du même niveau que la classe de départ.',
    action: 'Choisissez une classe du même niveau pour les redoublants.',
  },
  PROMOTION_MISSING_TARGETS: {
    message: ({ count: n }) => {
      const total = count(n)
      return total === null
        ? 'Des élèves n’ont pas de classe cible.'
        : `${total} ${plural(total, 'élève n’a pas de classe cible', 'élèves n’ont pas de classe cible')}.`
    },
    action: 'Complétez la classe cible de chaque élève avant de confirmer.',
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
  IMPORT_TOO_MANY_ROWS: {
    message: ({ count: rows, max }) => {
      const n = count(rows)
      const limit = count(max) ?? 500
      return n === null
        ? `Ce fichier dépasse la limite de ${limit} élèves par import.`
        : `Ce fichier contient ${n} lignes ; l’import est limité à ${limit} élèves à la fois.`
    },
    action: 'Découpez le fichier en plusieurs lots, puis recommencez.',
  },
  IMPORT_STALE_PREVIEW: {
    message: () => 'Les dossiers ont changé depuis la vérification.',
    action: 'Relancez la vérification avant de confirmer l’import.',
  },
  IMPORT_UNRESOLVED_DECISIONS: {
    message: ({ count: rows }) => {
      const n = count(rows)
      return n === null
        ? 'Des lignes demandent encore votre décision avant de confirmer.'
        : `${n} ${plural(n, 'ligne demande', 'lignes demandent')} encore votre choix avant de confirmer.`
    },
    action: 'Tranchez chaque ligne en attente dans le tableau d’aperçu, puis confirmez.',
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
