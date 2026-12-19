// Règles pures de sortie d'élève (testables sans base de données).

export type StudentExitReasonValue = 'TRANSFER' | 'WITHDRAWAL' | 'GRADUATION' | 'EXCLUSION' | 'OTHER'
export type TargetStudentStatus = 'TRANSFERRED' | 'ALUMNI' | 'INACTIVE'
export type TargetEnrollmentStatus = 'TRANSFERRED' | 'COMPLETED' | 'WITHDRAWN'

export function exitReasonToStudentStatus(reason: StudentExitReasonValue): TargetStudentStatus {
  switch (reason) {
    case 'TRANSFER':
      return 'TRANSFERRED'
    case 'GRADUATION':
      return 'ALUMNI'
    case 'WITHDRAWAL':
    case 'EXCLUSION':
    case 'OTHER':
      return 'INACTIVE'
  }
}

export function exitReasonToEnrollmentStatus(reason: StudentExitReasonValue): TargetEnrollmentStatus {
  switch (reason) {
    case 'TRANSFER':
      return 'TRANSFERRED'
    case 'GRADUATION':
      return 'COMPLETED'
    case 'WITHDRAWAL':
    case 'EXCLUSION':
    case 'OTHER':
      return 'WITHDRAWN'
  }
}
