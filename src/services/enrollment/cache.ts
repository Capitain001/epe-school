import { CACHE } from '@/cache/server/key'

type Ids = { enrollmentId?: string; studentId?: string; classroomIds?: string[] }

// Une inscription change : la liste des inscriptions, la colonne « classe » des élèves
// (STUDENT liste + détail) et les effectifs des classes concernées (CLASSROOM).
const affected = (schoolId: string, { enrollmentId, studentId, classroomIds = [] }: Ids = {}) => [
  CACHE.ENROLLMENT(schoolId),
  ...(enrollmentId ? [CACHE.ENROLLMENT(schoolId, enrollmentId)] : []),
  CACHE.STUDENT(schoolId),
  ...(studentId ? [CACHE.STUDENT(schoolId, studentId)] : []),
  CACHE.CLASSROOM(schoolId),
  ...classroomIds.map((classroomId) => CACHE.CLASSROOM(schoolId, classroomId)),
]

export const ENROLLMENT_GRAPH = {
  ENROLLMENT_CREATED: (schoolId: string, ids?: Ids) => affected(schoolId, ids),
  ENROLLMENT_UPDATED: (schoolId: string, ids?: Ids) => affected(schoolId, ids),
  ENROLLMENT_CLASS_CHANGED: (schoolId: string, ids?: Ids) => affected(schoolId, ids),
  ENROLLMENT_WITHDRAWN: (schoolId: string, ids?: Ids) => affected(schoolId, ids),
}
