export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

// schoolId (session), status/enrolledAt (serveur) et finalDecision (conseil de classe) ne viennent jamais du formulaire.
export type CreateEnrollmentData = Pick<Prisma.EnrollmentUncheckedCreateInput, 'studentId' | 'classroomId' | 'isRepeater'>
// Seule la classe change ; l'élève est l'ancre de l'historique (changement = clôture + nouvelle ligne).
export type ChangeEnrollmentClassData = Pick<Prisma.EnrollmentUncheckedCreateInput, 'classroomId'>
