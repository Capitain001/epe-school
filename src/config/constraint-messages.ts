// src/config/constraint-messages.ts
// Messages métier des contraintes UNIQUE, indexés par NOM de contrainte Postgres
// (convention Prisma : <Modèle>_<champs>_key). Écrits à la main ; tout ce qui n'est pas listé
// ici reçoit le message par défaut du générateur.
// Après modification : `bun run generate:db` (une clé qui ne correspond à aucune contrainte fait échouer le script).
export const CONSTRAINT_MESSAGES: Record<string, string> = {
  // tenant / gouvernance
  User_email_key: 'Cet email est déjà utilisé',
  SuperAdmin_email_key: 'Cet email est déjà utilisé',
  School_organizationId_name_key: 'Une école porte déjà ce nom dans cette organisation',
  UserSchool_userId_schoolId_role_key: 'Cet utilisateur a déjà ce rôle dans cette école',
  Teacher_userId_schoolId_key: 'Cet utilisateur est déjà enseignant dans cette école',

  // référentiels académiques
  Classroom_academicYearId_name_key: 'Une classe porte déjà ce nom pour cette année',
  Term_academicYearId_order_key: 'Ce numéro de période existe déjà pour cette année',
  ClassSubject_classroomId_subjectId_key: 'Cette matière est déjà rattachée à cette classe',

  // élèves
  Student_schoolId_matricule_key: 'Ce matricule existe déjà dans cette école',
  Enrollment_studentId_classroomId_key: 'Cet élève est déjà inscrit dans cette classe',
  GuardianStudent_guardianId_studentId_key: 'Ce parent est déjà lié à cet élève',

  // finance
  StudentFee_enrollmentId_feeStructureId_key: 'Ces frais sont déjà attribués à cette inscription',
  Payment_schoolId_receiptNumber_key: 'Ce numéro de reçu existe déjà dans cette école',
}
