import type { PrismaUniqueConstraint } from '../utils/prisma-schema'

const CUSTOM_MESSAGES: Record<string, string> = {
  'School:organizationId,name': 'Une école porte déjà ce nom dans cette organisation',
  'UserSchool:role,schoolId,userId': 'Cet utilisateur a déjà ce rôle dans cette école',
  'AcademicYear:name,schoolId': 'Ce nom existe déjà dans cette école',
  'Cycle:name,schoolId': 'Ce nom existe déjà dans cette école',
  'GradeLevel:name,schoolId': 'Ce nom existe déjà dans cette école',
  'Series:name,schoolId': 'Ce nom existe déjà dans cette école',
  'Subject:name,schoolId': 'Ce nom existe déjà dans cette école',
  'Room:name,schoolId': 'Ce nom existe déjà dans cette école',
  'Classroom:academicYearId,name': 'Une classe porte déjà ce nom pour cette année',
  'Term:academicYearId,order': 'Ce numéro de période existe déjà pour cette année',
  'ClassSubject:classroomId,subjectId': 'Cette matière est déjà rattachée à cette classe',
  'Student:matricule,schoolId': 'Ce matricule existe déjà dans cette école',
  'Enrollment:classroomId,studentId': 'Cet élève est déjà inscrit dans cette classe',
  'GuardianStudent:guardianId,studentId': 'Ce parent est déjà lié à cet élève',
  'StudentFee:enrollmentId,feeStructureId': 'Ces frais sont déjà attribués à cette inscription',
}

function messageFor(constraint: PrismaUniqueConstraint) {
  const fields = [...constraint.fields].sort()
  const custom = CUSTOM_MESSAGES[`${constraint.modelName}:${fields.join(',')}`]
  if (custom) return custom
  if (fields.includes('email')) return 'Cet email est déjà utilisé'
  if (fields.includes('schoolId')) return 'Cette valeur existe déjà dans cette école'
  return 'Cette valeur est déjà utilisée'
}

export function renderConstraints(constraints: PrismaUniqueConstraint[]) {
  const entries = [...constraints]
    .sort((left, right) => left.name.localeCompare(right.name))
    .map(
      (constraint) =>
        `  ${JSON.stringify(constraint.name)}: ${JSON.stringify(messageFor(constraint))},`,
    )

  return [
    '// Généré par scripts/generate/db/constraints.ts — ne pas modifier manuellement.',
    'export const CONSTRAINT_ERROR = {',
    ...entries,
    '} as const',
    '',
  ].join('\n')
}
