import { prisma } from '@/lib/prisma'
import { invalidateEvent } from '@/cache/server/graph'
import { tryConstraint } from '@/utils/server/prisma'
import type { CreateClassroomOutput, UpdateClassroomOutput } from '../validation'

const classroomSelect = {
  id: true,
  academicYearId: true,
  gradeLevelId: true,
  seriesId: true,
  mainTeacherId: true,
  name: true,
  maxStudents: true,
} as const

export async function createClassroom(data: CreateClassroomOutput & { schoolId: string }) {
  const classroom = await tryConstraint(
    prisma.classroom.create({ data, select: classroomSelect }),
  )

  await invalidateEvent('CLASSROOM_CREATED', data.schoolId)
  return classroom
}

export async function updateClassroom(classroomId: string, schoolId: string, data: UpdateClassroomOutput['data']) {
  const classroom = await tryConstraint(
    prisma.classroom.update({
      where: { id: classroomId, schoolId, deletedAt: null },
      data,
      select: classroomSelect,
    }),
  )

  await invalidateEvent('CLASSROOM_UPDATED', schoolId, classroomId)
  return classroom
}

export async function removeClassroom(classroomId: string, schoolId: string) {
  await prisma.classroom.update({
    where: { id: classroomId, schoolId, deletedAt: null },
    data: { deletedAt: new Date() },
    select: { id: true },
  })

  await invalidateEvent('CLASSROOM_REMOVED', schoolId, classroomId)
  return { id: classroomId }
}
