// Contenu des aides de l'espace élèves (popover, panneau, dialogue plein écran).
// Seul endroit où ces textes sont écrits : les composants de @epe/ui les lisent par clé via `getHelpEntry`.
import type { HelpCatalog } from '@epe/ui'

export const STUDENT_HELP = {
  'student.status': {
    title: 'Statut de l’élève',
    short: 'Le statut dit où en est l’élève dans l’école. Seul un élève actif peut être inscrit dans une classe.',
    paragraphs: [
      'Le statut décrit la situation de l’élève dans l’école. Il est modifié par les mouvements : sortie, transfert, réadmission.',
      'Seul un élève actif peut être inscrit dans une classe. Les autres dossiers restent consultables avec leur historique.',
    ],
    items: [
      'Actif : l’élève fait partie de l’école et peut être inscrit.',
      'Transféré : l’élève a quitté l’école pour un autre établissement.',
      'Ancien élève : l’élève a terminé sa scolarité dans l’école.',
      'Inactif : le dossier est conservé, sans suivi en cours.',
    ],
  },
  'student.birthPlace': {
    title: 'Lieu de naissance',
    short: 'Commune ou ville de naissance, comme sur l’acte de naissance (120 caractères au plus).',
    paragraphs: [
      'Recopiez le lieu tel qu’il figure sur l’acte de naissance. Il est repris dans les documents et dans l’export des candidats aux examens.',
      'Le champ accepte jusqu’à 120 caractères, à la saisie comme à l’import d’un fichier.',
    ],
  },
  'enrollment.repeater': {
    title: 'Redoublant',
    short: 'L’élève refait le même niveau que l’année précédente.',
    paragraphs: [
      'Cochez « redoublant » quand l’élève est inscrit une seconde fois dans le même niveau. L’information suit l’inscription : elle ne change pas le dossier de l’élève.',
    ],
  },
  'import.csv': {
    title: 'Format CSV attendu et exemple type',
    short: 'Fichier CSV (UTF-8) avec séparateur ; ou , et en-têtes en français ou en anglais.',
    paragraphs: [
      'La première ligne doit contenir les noms de colonnes (en français ou en anglais). Le séparateur peut être un point-virgule (;) ou une virgule (,). Aucune donnée n’est enregistrée avant votre confirmation après vérification.',
      'Exemple type (Élèves) : lastName;firstName;sex;dateOfBirth;birthPlace — MENSAH;Ama;F;2014-05-12;Lomé',
    ],
    items: [
      'Élèves : Nom *, Prénom *, Sexe (M/F), Date de naissance (AAAA-MM-JJ), Lieu de naissance (120 car. max).',
      'Enseignants : Nom *, Prénom *, Date d’embauche (AAAA-MM-JJ), Contrat (PERMANENT / CONTRACT / VACATAIRE).',
      'Tuteurs : Nom *, Prénom *, Profession.',
    ],
  },
  'enrollment.bulk': {
    title: 'Règles de l’inscription en lot',
    short: 'Tout ou rien en une transaction, dans la limite de l’effectif maximum de chaque classe.',
    paragraphs: [
      'L’inscription en lot vérifie chaque élève avant toute écriture : élève actif, aucune autre inscription en cours cette année et places restantes dans la classe cible.',
      'L’application est tout ou rien : si un élève est refusé ou si la capacité est dépassée, rien n’est enregistré tant que vous n’avez pas retiré les lignes concernées ou changé de classe.',
    ],
    items: [
      'Date d’entrée : proposée par défaut sur la rentrée ou le jour même ; modifiez-la avec la date réelle d’arrivée.',
      'Frais de scolarité : désactivés par défaut à l’amorçage (les élèves ont parfois déjà payé). Cochez l’option à la rentrée pour créer automatiquement les frais applicables.',
    ],
  },
  'student.privacy': {
    title: 'Confidentialité : qui voit la santé et les notes ?',
    short: 'La santé et les notes internes sont filtrées côté serveur selon les droits de chaque membre.',
    paragraphs: [
      'Les informations de santé (groupe sanguin, allergies, traitement, consigne d’urgence) ne sont visibles et modifiables que par la direction, l’administration et les personnes disposant du droit médical (DOCUMENT_MEDICAL).',
      'Les notes confidentielles du dossier ne sont accessibles qu’à la direction, l’administration et aux personnes disposant du droit Discipline. Le dossier confidentiel appartient à l’établissement et n’est jamais remis automatiquement à la famille.',
    ],
    items: [
      'Chaque modification des informations médicales ou confidentielles est enregistrée dans le journal d’audit.',
      'Un utilisateur sans droit ne reçoit jamais ces données depuis le serveur.',
    ],
  },
} as const satisfies HelpCatalog
