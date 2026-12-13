// scripts/generate/api/config.ts
/**
 * Configuration du générateur d'API — tout ce qui est propre au projet vit ici.
 *
 * SCHOOL_ID_CHECK — assertion de scope tenant (skill service-module-pattern : « schoolId oublié
 * dans un where, y compris sur une table enfant » = anti-pattern). Non bloquant : avertit quand
 * un appel prisma.<Model>.<méthode> n'a pas `schoolId` dans son `where` racine.
 *
 *   exemptFns     : fonctions exemptées (lookup par clé globale, scope vérifié autrement).
 *   exemptDirs    : répertoires entiers exemptés (préfixe de chemin relatif à la racine).
 *   globalModels  : modèles sans scope tenant (id global-unique).
 *   profileModels : modèles scopés par tenant où un lookup sans schoolId est ambigu.
 *
 * Modèles scopés PAR RELATION (pas de colonne schoolId directe — Guardian, GuardianStudent,
 * Message, ChannelMember…) : le scope passe par un join (`where: { channel: { schoolId } }`) →
 * le check les signale en « nested ». Ajouter ici ceux dont le scope est vérifié autrement.
 */
export const SCHOOL_ID_CHECK = {
  enabled: true,
  fieldName: "schoolId",

  exemptFns: [] as string[],

  exemptDirs: ["src/services/auth/"],

  // Tables Better Auth + référentiel plateforme : pas de tenant.
  globalModels: ["User", "Session", "Account", "Verification", "Plan", "Permission"],

  profileModels: ["Teacher", "Student"],

  messages: {
    absent: (model: string, method: string, fieldName: string) =>
      `prisma.${model}.${method} : where racine sans ${fieldName} — scope non vérifié`,
    nested: (model: string, method: string, fieldName: string) =>
      `prisma.${model}.${method} : ${fieldName} possiblement imbriqué dans where/select — relecture requise`,
    absentProfile: (model: string, method: string, fieldName: string) =>
      `prisma.${model}.${method} : modèle profil — ${fieldName} absent du where racine (lookup ambigu si l'utilisateur appartient à plusieurs écoles).`,
    nestedProfile: (model: string, method: string, fieldName: string) =>
      `prisma.${model}.${method} : modèle profil — ${fieldName} imbriqué dans where/select. Vérifier que le filtre couvre bien le bon profil.`,
  },
} as const;

export type SchoolIdCheckConfig = typeof SCHOOL_ID_CHECK;

/** Conventions de fichiers/imports (doivent correspondre au tsconfig.json). */
export const PROJECT_LAYOUT = {
  pathAlias: {
    baseUrl: ".",
    paths: { "@/*": ["./src/*"] },
  },
  servicesRoot: "src/services",
  dirNames: {
    db: "database",
    actions: "actions",
  },
} as const;

export type ProjectLayoutConfig = typeof PROJECT_LAYOUT;
