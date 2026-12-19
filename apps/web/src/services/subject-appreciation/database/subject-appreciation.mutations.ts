import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { isTeacherActive } from '@/services/teacher/server'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import type { SaveSubjectAppreciationOutput } from '../validation'

export async function saveSubjectAppreciation(data: SaveSubjectAppreciationOutput & { schoolId: string }) {
  if (!(await isTeacherActive(data.authorId, data.schoolId))) {
    throw new AppError({ message: 'Enseignant auteur introuvable', code: ERROR_CODES.NOT_FOUND })
  }

  const record = await tryConstraint(
    prisma.subjectAppreciation.upsert({
      where: {
        enrollmentId_subjectId_termId: {
          enrollmentId: data.enrollmentId,
          subjectId: data.subjectId,
          termId: data.termId,
        },
      },
      create: data,
      update: { text: data.text, authorId: data.authorId },
      select: { id: true, enrollmentId: true, subjectId: true, termId: true, text: true },
    }),
  )

  await invalidateEvent('SUBJECT_APPRECIATION_SAVED', data.schoolId)
  return record
}
