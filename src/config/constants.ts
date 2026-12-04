// src/config/constants.ts
import { UI } from "./ui";

export type ApiResponse<T = unknown> = { data: T } | { error: string };

export type DataResponse<T> = {
  data: T | null;
  error: string | null;
};

type StatusCode = (typeof STATUS)[keyof typeof STATUS];

export class AppError extends Error {
  constructor(message: string, public readonly status: StatusCode) {
    super(message);
  }
}

export const STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  SERVER_ERROR: 500,
} as const;

export const ERRORS = {
  NOT_FOUND: "Ressource introuvable.",
  BAD_REQUEST: "Requête invalide.",
  SERVER: "Erreur interne — réessayez.",
  AUDIT_LOG: "[audit-log] Erreur lors de la journalisation",
  UI,

  AUTH: {
    UNAUTHORIZED: "Non authentifié — connectez-vous d'abord.",
    FORBIDDEN: "Accès refusé",
  },

  ORG: {
    NOT_FOUND: "Organisation non trouvée",
  },

  SCHOOL: {
    NOT_FOUND: "École non trouvée",
  },

  BILLING: {
    PLAN_NOT_FOUND: "Plan introuvable — seed manquant",
  },

  ACADEMIC: {
    YEAR_NOT_FOUND: "Année scolaire non trouvée",
    INVALID_PERIOD: "La date de fin doit suivre la date de début",
  },

  INVITATION: {
    STUDENT_ALREADY_LINKED: "Ce dossier élève est introuvable ou déjà lié à un compte",
  },

  APPROVAL: {
    NOT_FOUND: "Demande introuvable ou déjà traitée",
    FORBIDDEN: "Vous n'êtes pas autorisé à modifier ce dossier",
  },

  EVALUATION: {
    LOCKED: "Notes verrouillées — saisie fermée",
    OVER_MAX: "Note au-dessus du barème",
    FOREIGN_ENROLLMENT: "Un élève n'appartient pas à cette classe",
  },

  SCHEDULE: {
    CONFLICT: "CONFLICT_SCHEDULE",
    CONFLICT_MESSAGE: "Conflit détecté (salle ou enseignant déjà réservé) sur ce créneau",
  },

  TIMETABLE: {
    INVALID_RANGE: "L'heure de fin doit suivre l'heure de début",
    OVERLAP_CLASS: "La classe a déjà cours sur ce créneau",
    OVERLAP_TEACHER: "L'enseignant a déjà cours sur ce créneau",
    OVERLAP_ROOM: "La salle est déjà occupée sur ce créneau",
  },

  UNIQUE: {
    DEFAULT: "Cette valeur est déjà utilisée",
    EMAIL: "Cet email est déjà utilisé",
    NAME: "Ce nom est déjà utilisé",
    CODE: "Ce code existe déjà",
  },

  DB: {
    NOT_FOUND: "La ressource est introuvable",
    FOREIGN_KEY: "Impossible de supprimer cet élément car il est utilisé ailleurs",
    OVERLAP: "Conflit de planification détecté",
    TIMEOUT: "L'opération a pris trop de temps (timeout). Veuillez réessayer.", //P2028
    UNREACHABLE: "Service temporairement indisponible — réessayez dans quelques instants",
  },
} as const;

export type ErrorKey = keyof typeof ERRORS;

type ErrorResponse = Extract<ApiResponse<unknown>, { error: string }>;
export const ERROR_KEY: keyof ErrorResponse = "error";

export const PRISMA_UNIQUE_MAP: Record<string, string> = {
  code: ERRORS.UNIQUE.CODE,
  email: ERRORS.UNIQUE.EMAIL,
  name: ERRORS.UNIQUE.NAME,
};

export const DB_CONSTRAINTS = {
  ROOM_OVERLAP: "no_room_overlap",
  TEACHER_OVERLAP: "no_teacher_overlap",
  CLASS_OVERLAP: "no_class_overlap_global",
  GROUP_OVERLAP: "no_group_overlap",
} as const;

export const CONSTRAINT_ERROR: Record<string, string> = {
  // tenant / gouvernance
  email: ERRORS.UNIQUE.EMAIL,
  "name,organizationId": "Une école porte déjà ce nom dans cette organisation",
  "role,schoolId,userId": "Cet utilisateur a déjà ce rôle dans cette école",

  // référentiels académiques
  "name,schoolId": "Ce nom existe déjà dans cette école",
  "academicYearId,name": "Une classe porte déjà ce nom pour cette année",
  "academicYearId,order": "Ce numéro de période existe déjà pour cette année",
  "classroomId,subjectId": "Cette matière est déjà rattachée à cette classe",

  // élèves
  "matricule,schoolId": "Ce matricule existe déjà dans cette école",
  "classroomId,studentId": "Cet élève est déjà inscrit dans cette classe",
  "guardianId,studentId": "Ce parent est déjà lié à cet élève",

  // finance
  "enrollmentId,feeStructureId": "Ces frais sont déjà attribués à cette inscription",
};

export const ERROR_CODES = {
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  BAD_REQUEST: "BAD_REQUEST",
  SERVER: "SERVER",
  CONFLICT: "CONFLICT",
  UNAVAILABLE: "UNAVAILABLE",
  VALIDATION: "VALIDATION",
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];
export type ConstraintName = keyof typeof CONSTRAINT_ERROR;

export const TRIGGER_ERROR: Record<string, string> = {};
