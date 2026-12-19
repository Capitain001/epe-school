import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { isTeacherActive } from '@/services/teacher/server'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import type { CreateLessonLogOutput, UpdateLessonLogDataOutput } from '../validation'

const lessonLogMutationSelect = {
  id: true,
  slotId: true,
  date: true,
  content: true,
  homework: true,
  dueDate: true,
} as const

export async function createLessonLog(data: CreateLessonLogOutput & { schoolId: string }) {
  if (!(await isTeacherActive(data.authorId, data.schoolId))) {
    throw new AppError({ message: 'Enseignant auteur introuvable', code: ERROR_CODES.NOT_FOUND })
  }

  const record = await tryConstraint(
    prisma.lessonLog.create({ data, select: lessonLogMutationSelect }),
  )

  await invalidateEvent('LESSON_LOG_CREATED', data.schoolId)
  return record
}

export async function updateLessonLog(
  lessonLogId: string,
  schoolId: string,
  data: UpdateLessonLogDataOutput,
) {
  const record = await tryConstraint(
    prisma.lessonLog.update({
      where: { id: lessonLogId, schoolId },
      data,
      select: lessonLogMutationSelect,
    }),
  )

  await invalidateEvent('LESSON_LOG_UPDATED', schoolId, lessonLogId)
  return record
}

export async function deleteLessonLog(lessonLogId: string, schoolId: string) {
  await tryConstraint(
    prisma.lessonLog.delete({ where: { id: lessonLogId, schoolId }, select: { id: true } }),
  )

  await invalidateEvent('LESSON_LOG_DELETED', schoolId, lessonLogId)
  return { id: lessonLogId }
}
