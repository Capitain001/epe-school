import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const teacherSelect = {
  id: true,
  hireDate: true,
  employmentType: true,
  user: { select: { firstName: true, lastName: true, authUser: { select: { email: true } } } },
} as const

export async function getTeachers(schoolId: string) {
  'use cache'
  cacheTag(CACHE.TEACHER(schoolId))
  cacheLife(CACHE.TEACHER.life)

  const teachers = await prisma.teacher.findMany({
    where: { schoolId, deletedAt: null },
    select: teacherSelect,
    orderBy: [{ user: { lastName: 'asc' } }, { user: { firstName: 'asc' } }],
  })
  // Un enseignant peut ne pas avoir (encore ou plus) de compte : email null.
  return teachers.map(({ user: { authUser, ...person }, ...teacher }) => ({
    ...teacher,
    user: { ...person, email: authUser?.email ?? null },
  }))
}

/** Contrôle d'existence (non caché) pour les services qui écrivent un lien vers un enseignant. */
export async function isTeacherActive(teacherId: string, schoolId: string) {
  const teacher = await prisma.teacher.findFirst({
    where: { id: teacherId, schoolId, deletedAt: null },
    select: { id: true },
  })
  return teacher !== null
}

/** Rattachement d'une pièce jointe (T2a) : l'objet existe-t-il dans l'école ? Non caché : sert à écrire. */
export async function findTeacherForDocument(id: string, schoolId: string) {
  return prisma.teacher.findFirst({
    where: { id, schoolId, deletedAt: null },
    select: { id: true },
  })
}
