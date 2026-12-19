import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'
import { CURRENT_ENROLLMENT } from '@/services/enrollment/scope'

const classroomSelect = {
  id: true,
  academicYearId: true,
  gradeLevelId: true,
  seriesId: true,
  mainTeacherId: true,
  name: true,
  maxStudents: true,
  gradeLevel: { select: { id: true, name: true } },
  series: { select: { id: true, name: true } },
  // Effectif = inscriptions en cours (les ENROLLMENT_* invalident CACHE.CLASSROOM).
  _count: { select: { enrollments: { where: CURRENT_ENROLLMENT } } },
} as const

export async function getClassrooms(schoolId: string, academicYearId?: string) {
  'use cache'
  cacheTag(CACHE.CLASSROOM(schoolId))
  cacheLife(CACHE.CLASSROOM.life)

  return prisma.classroom.findMany({
    where: { schoolId, deletedAt: null, ...(academicYearId ? { academicYearId } : {}) },
    select: classroomSelect,
    orderBy: [{ gradeLevel: { order: 'asc' } }, { name: 'asc' }],
  })
}

export async function getClassroom(classroomId: string, schoolId: string) {
  'use cache'
  cacheTag(CACHE.CLASSROOM(schoolId, classroomId))
  cacheLife(CACHE.CLASSROOM.life)

  return prisma.classroom.findFirst({
    where: { id: classroomId, schoolId, deletedAt: null },
    select: classroomSelect,
  })
}

/** Contrôle d'existence (non caché) pour les services qui écrivent un lien vers une classe. */
export async function isClassroomActive(classroomId: string, schoolId: string) {
  const classroom = await prisma.classroom.findFirst({
    where: { id: classroomId, schoolId, deletedAt: null },
    select: { id: true },
  })
  return classroom !== null
}

/** Infos de placement (non cachées) pour l'admission d'un candidat et l'attribution des frais. */
export async function getClassroomPlacementInfo(classroomId: string, schoolId: string) {
  return prisma.classroom.findFirst({
    where: { id: classroomId, schoolId, deletedAt: null },
    select: { id: true, academicYearId: true, gradeLevelId: true, seriesId: true },
  })
}

/** Rattachement d'une pièce jointe (T2a) : l'objet existe-t-il dans l'école ? Non caché : sert à écrire. */
export async function findClassroomForDocument(id: string, schoolId: string) {
  return prisma.classroom.findFirst({
    where: { id, schoolId, deletedAt: null },
    select: { id: true },
  })
}
