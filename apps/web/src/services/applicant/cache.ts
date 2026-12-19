import { CACHE } from '@/cache/server/key'

export const APPLICANT_GRAPH = {
  APPLICANT_CREATED: (schoolId: string) => [CACHE.APPLICANT(schoolId)],
  APPLICANT_UPDATED: (schoolId: string, applicantId?: string) => [
    CACHE.APPLICANT(schoolId),
    ...(applicantId ? [CACHE.APPLICANT(schoolId, applicantId)] : []),
  ],
  APPLICANT_ADMITTED: (schoolId: string, applicantId?: string) => [
    CACHE.APPLICANT(schoolId),
    ...(applicantId ? [CACHE.APPLICANT(schoolId, applicantId)] : []),
    CACHE.STUDENT(schoolId),
    CACHE.ENROLLMENT(schoolId),
    CACHE.CLASSROOM(schoolId),
    CACHE.STUDENT_FEE(schoolId),
  ],
}
