// Registre unique des 20 entités répliquées hub → cloud (T1d-suite, Lot 1).
// Fonctions pures (aucune dépendance DB ni `server-only`) : testable avec `node --test`.
// Règle : `UserSchool`, `Organization`, `School` et le schéma `auth` ne sont JAMAIS répliqués.

export const REPLICATION_TIERS = [1, 2, 3, 4, 5] as const
export type ReplicationTier = (typeof REPLICATION_TIERS)[number]

export type ReplicationDeleteMode = 'soft' | 'hard'

export interface ReplicationEntitySpec<TName extends string = string> {
  readonly name: TName
  readonly prismaModel: string
  readonly tier: ReplicationTier
  /** Faux uniquement pour `User` (global, sans colonne `schoolId`, jamais effacé par `RESET`). */
  readonly hasSchoolId: boolean
  readonly deleteMode: ReplicationDeleteMode
  /** Parents directs dans le graphe de réplication (strictement de niveau inférieur). */
  readonly parents: readonly string[]
  /** Liste blanche explicite de colonnes scalaires répliquées (jamais « toutes les colonnes »). */
  readonly columns: readonly string[]
  /** Sous-ensemble de `columns` contenant des dates/horodatages sérialisés en ISO 8601. */
  readonly dateColumns: readonly string[]
}

export const REPLICATION_ENTITY_REGISTRY = {
  // ─── Niveau 1 : entités sans parent autre que School (ou globales) ─────────
  User: {
    name: 'User',
    prismaModel: 'user',
    tier: 1,
    hasSchoolId: false,
    deleteMode: 'soft',
    parents: [],
    // Profil uniquement : `settings` (préférences UI locales) et `auth.*` ne quittent jamais le hub.
    columns: ['id', 'firstName', 'lastName', 'sex', 'dateOfBirth', 'birthPlace', 'nationality', 'avatarUrl', 'createdAt', 'updatedAt', 'deletedAt'],
    dateColumns: ['dateOfBirth', 'createdAt', 'updatedAt', 'deletedAt'],
  },
  AcademicYear: {
    name: 'AcademicYear',
    prismaModel: 'academicYear',
    tier: 1,
    hasSchoolId: true,
    deleteMode: 'hard',
    parents: [],
    columns: ['id', 'schoolId', 'name', 'startDate', 'endDate', 'isCurrent', 'createdAt', 'updatedAt'],
    dateColumns: ['startDate', 'endDate', 'createdAt', 'updatedAt'],
  },
  Cycle: {
    name: 'Cycle',
    prismaModel: 'cycle',
    tier: 1,
    hasSchoolId: true,
    deleteMode: 'hard',
    parents: [],
    columns: ['id', 'schoolId', 'name', 'order', 'createdAt', 'updatedAt'],
    dateColumns: ['createdAt', 'updatedAt'],
  },
  Series: {
    name: 'Series',
    prismaModel: 'series',
    tier: 1,
    hasSchoolId: true,
    deleteMode: 'hard',
    parents: [],
    columns: ['id', 'schoolId', 'name', 'description', 'createdAt', 'updatedAt'],
    dateColumns: ['createdAt', 'updatedAt'],
  },
  Subject: {
    name: 'Subject',
    prismaModel: 'subject',
    tier: 1,
    hasSchoolId: true,
    deleteMode: 'hard',
    parents: [],
    columns: ['id', 'schoolId', 'name', 'code', 'isOptional', 'createdAt', 'updatedAt'],
    dateColumns: ['createdAt', 'updatedAt'],
  },
  Room: {
    name: 'Room',
    prismaModel: 'room',
    tier: 1,
    hasSchoolId: true,
    deleteMode: 'hard',
    parents: [],
    columns: ['id', 'schoolId', 'name', 'capacity', 'createdAt', 'updatedAt'],
    dateColumns: ['createdAt', 'updatedAt'],
  },
  TimePeriod: {
    name: 'TimePeriod',
    prismaModel: 'timePeriod',
    tier: 1,
    hasSchoolId: true,
    deleteMode: 'hard',
    parents: [],
    columns: ['id', 'schoolId', 'label', 'order', 'startTime', 'endTime', 'isBreak', 'createdAt', 'updatedAt'],
    dateColumns: ['createdAt', 'updatedAt'],
  },

  // ─── Niveau 2 ──────────────────────────────────────────────────────────────
  GradeLevel: {
    name: 'GradeLevel',
    prismaModel: 'gradeLevel',
    tier: 2,
    hasSchoolId: true,
    deleteMode: 'hard',
    parents: ['Cycle'],
    columns: ['id', 'schoolId', 'cycleId', 'name', 'order', 'createdAt', 'updatedAt'],
    dateColumns: ['createdAt', 'updatedAt'],
  },
  Teacher: {
    name: 'Teacher',
    prismaModel: 'teacher',
    tier: 2,
    hasSchoolId: true,
    deleteMode: 'soft',
    parents: ['User'],
    columns: ['id', 'userId', 'schoolId', 'hireDate', 'employmentType', 'createdAt', 'updatedAt', 'deletedAt'],
    dateColumns: ['hireDate', 'createdAt', 'updatedAt', 'deletedAt'],
  },
  Student: {
    name: 'Student',
    prismaModel: 'student',
    tier: 2,
    hasSchoolId: true,
    deleteMode: 'soft',
    parents: ['User'],
    columns: ['id', 'schoolId', 'userId', 'matricule', 'status', 'createdAt', 'updatedAt', 'deletedAt'],
    dateColumns: ['createdAt', 'updatedAt', 'deletedAt'],
  },
  Term: {
    name: 'Term',
    prismaModel: 'term',
    tier: 2,
    hasSchoolId: true,
    deleteMode: 'hard',
    parents: ['AcademicYear'],
    columns: ['id', 'schoolId', 'academicYearId', 'name', 'startDate', 'endDate', 'createdAt', 'updatedAt'],
    dateColumns: ['startDate', 'endDate', 'createdAt', 'updatedAt'],
  },

  // ─── Niveau 3 ──────────────────────────────────────────────────────────────
  Classroom: {
    name: 'Classroom',
    prismaModel: 'classroom',
    tier: 3,
    hasSchoolId: true,
    deleteMode: 'soft',
    parents: ['AcademicYear', 'GradeLevel', 'Series', 'Teacher'],
    columns: ['id', 'schoolId', 'academicYearId', 'gradeLevelId', 'seriesId', 'mainTeacherId', 'name', 'maxStudents', 'createdAt', 'updatedAt', 'deletedAt'],
    dateColumns: ['createdAt', 'updatedAt', 'deletedAt'],
  },

  // ─── Niveau 4 ──────────────────────────────────────────────────────────────
  Enrollment: {
    name: 'Enrollment',
    prismaModel: 'enrollment',
    tier: 4,
    hasSchoolId: true,
    deleteMode: 'soft',
    parents: ['Student', 'Classroom'],
    columns: ['id', 'schoolId', 'studentId', 'classroomId', 'status', 'movementType', 'isRepeater', 'enrolledAt', 'leftAt', 'finalDecision', 'createdAt', 'updatedAt', 'deletedAt'],
    dateColumns: ['enrolledAt', 'leftAt', 'createdAt', 'updatedAt', 'deletedAt'],
  },
  ClassSubject: {
    name: 'ClassSubject',
    prismaModel: 'classSubject',
    tier: 4,
    hasSchoolId: true,
    deleteMode: 'hard',
    parents: ['Classroom', 'Subject', 'Teacher'],
    columns: ['id', 'schoolId', 'classroomId', 'subjectId', 'teacherId', 'coefficient', 'hoursPerWeek'],
    dateColumns: [],
  },
  TimetableSlot: {
    name: 'TimetableSlot',
    prismaModel: 'timetableSlot',
    tier: 4,
    hasSchoolId: true,
    deleteMode: 'soft',
    parents: ['Classroom', 'Subject', 'Teacher', 'Room', 'TimePeriod'],
    columns: ['id', 'schoolId', 'classroomId', 'subjectId', 'teacherId', 'roomId', 'periodId', 'dayOfWeek', 'isActive', 'createdAt', 'updatedAt', 'deletedAt'],
    dateColumns: ['createdAt', 'updatedAt', 'deletedAt'],
  },
  ClassCouncil: {
    name: 'ClassCouncil',
    prismaModel: 'classCouncil',
    tier: 4,
    hasSchoolId: true,
    deleteMode: 'hard',
    parents: ['Classroom', 'Term'],
    columns: ['id', 'schoolId', 'classroomId', 'termId', 'heldAt', 'isClosed', 'minutes', 'createdAt', 'updatedAt'],
    dateColumns: ['heldAt', 'createdAt', 'updatedAt'],
  },
  Evaluation: {
    name: 'Evaluation',
    prismaModel: 'evaluation',
    tier: 4,
    hasSchoolId: true,
    deleteMode: 'soft',
    parents: ['Classroom', 'Subject', 'Term'],
    columns: ['id', 'schoolId', 'classroomId', 'subjectId', 'termId', 'type', 'title', 'coefficient', 'maxScore', 'heldAt', 'isLocked', 'createdAt', 'updatedAt', 'deletedAt'],
    dateColumns: ['heldAt', 'createdAt', 'updatedAt', 'deletedAt'],
  },

  // ─── Niveau 5 ──────────────────────────────────────────────────────────────
  Grade: {
    name: 'Grade',
    prismaModel: 'grade',
    tier: 5,
    hasSchoolId: true,
    deleteMode: 'hard',
    parents: ['Evaluation', 'Enrollment'],
    columns: ['id', 'schoolId', 'evaluationId', 'enrollmentId', 'score', 'status', 'remark', 'createdAt', 'updatedAt'],
    dateColumns: ['createdAt', 'updatedAt'],
  },
  Attendance: {
    name: 'Attendance',
    prismaModel: 'attendance',
    tier: 5,
    hasSchoolId: true,
    deleteMode: 'hard',
    parents: ['Enrollment', 'TimetableSlot', 'User'],
    columns: ['id', 'schoolId', 'enrollmentId', 'slotId', 'date', 'status', 'minutesLate', 'justified', 'note', 'recordedById', 'createdAt', 'updatedAt'],
    dateColumns: ['date', 'createdAt', 'updatedAt'],
  },
  Document: {
    name: 'Document',
    prismaModel: 'document',
    tier: 5,
    hasSchoolId: true,
    deleteMode: 'soft',
    parents: ['User'],
    columns: ['id', 'schoolId', 'resourceType', 'resourceId', 'uploadedById', 'name', 'title', 'path', 'type', 'mimeType', 'sizeBytes', 'contentSha256', 'createdAt', 'deletedAt'],
    dateColumns: ['createdAt', 'deletedAt'],
  },
} as const satisfies Record<string, ReplicationEntitySpec>

export type FullReplicationEntityName = keyof typeof REPLICATION_ENTITY_REGISTRY

export const FULL_REPLICATION_ENTITIES = Object.keys(REPLICATION_ENTITY_REGISTRY) as readonly FullReplicationEntityName[]

const KNOWN_REPLICATION_ENTITIES = new Set<string>(FULL_REPLICATION_ENTITIES)

export function isFullReplicationEntity(entity: string): entity is FullReplicationEntityName {
  return KNOWN_REPLICATION_ENTITIES.has(entity)
}

export function entitiesForTier(tier: ReplicationTier): FullReplicationEntityName[] {
  return FULL_REPLICATION_ENTITIES.filter((entity) => REPLICATION_ENTITY_REGISTRY[entity].tier === tier)
}

/**
 * Ordre de suppression pour `RESET` (§5) : du niveau le plus haut au plus bas (5 → 1),
 * en excluant `User` (`hasSchoolId = false`) et `UserSchool` (jamais répliqué).
 */
export function buildResetDeletionOrder(): FullReplicationEntityName[] {
  const ordered: FullReplicationEntityName[] = []
  for (let i = REPLICATION_TIERS.length - 1; i >= 0; i -= 1) {
    const tier = REPLICATION_TIERS[i]!
    for (const entity of entitiesForTier(tier)) {
      if (REPLICATION_ENTITY_REGISTRY[entity].hasSchoolId) ordered.push(entity)
    }
  }
  return ordered
}

/** Vérifie la cohérence interne du registre (DAG strict par niveaux, colonnes valides). */
export function validateReplicationRegistry(): string[] {
  const errors: string[] = []
  for (const name of FULL_REPLICATION_ENTITIES) {
    const spec: ReplicationEntitySpec = REPLICATION_ENTITY_REGISTRY[name]
    if (!spec.columns.includes('id')) errors.push(`${name}: colonne 'id' manquante`)
    if (spec.hasSchoolId && !spec.columns.includes('schoolId')) errors.push(`${name}: colonne 'schoolId' manquante`)
    if (!spec.hasSchoolId && spec.columns.includes('schoolId')) errors.push(`${name}: 'schoolId' inattendue sur entité globale`)
    if (spec.deleteMode === 'soft' && !spec.columns.includes('deletedAt')) errors.push(`${name}: 'deletedAt' manquante sur entité soft-delete`)
    if (new Set(spec.columns).size !== spec.columns.length) errors.push(`${name}: doublon dans columns`)
    for (const dateCol of spec.dateColumns) {
      if (!spec.columns.includes(dateCol)) errors.push(`${name}: dateColumn '${dateCol}' absente de columns`)
    }
    for (const parent of spec.parents) {
      if (!isFullReplicationEntity(parent)) {
        errors.push(`${name}: parent inconnu '${parent}'`)
        continue
      }
      const parentTier = REPLICATION_ENTITY_REGISTRY[parent].tier
      if (parentTier >= spec.tier) {
        errors.push(`${name} (niveau ${spec.tier}): parent '${parent}' de niveau ${parentTier} non inférieur`)
      }
    }
  }
  return errors
}
