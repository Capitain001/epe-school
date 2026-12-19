export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateApplicantData = Pick<
  Prisma.ApplicantUncheckedCreateInput,
  | 'academicYearId'
  | 'gradeLevelId'
  | 'firstName'
  | 'lastName'
  | 'sex'
  | 'dateOfBirth'
  | 'guardianName'
  | 'guardianPhone'
>

export type UpdateApplicantStatusData = {
  status: 'WAITLISTED' | 'REJECTED' | 'WITHDRAWN'
  decisionNote?: string | null
}

export type AdmitApplicantData = {
  applicantId: string
  classroomId: string
  isRepeater?: boolean
  decisionNote?: string | null
}
