import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'
import { CURRENT_ENROLLMENT } from '@/services/enrollment/scope'

const studentSelect = {
  id: true,
  matricule: true,
  firstName: true,
  lastName: true,
  sex: true,
  dateOfBirth: true,
  birthPlace: true,
  status: true,
  // Inscription en cours (sans date de sortie ; une seule par élève et par année) — invalidée par les événements ENROLLMENT_*.
  enrollments: {
    where: CURRENT_ENROLLMENT,
    select: { id: true, classroom: { select: { id: true, name: true } } },
    take: 1,
  },
} as const

export async function getStudents(schoolId: string) {
  'use cache'
  cacheTag(CACHE.STUDENT(schoolId))
  cacheLife(CACHE.STUDENT.life)

  return prisma.student.findMany({
    where: { schoolId, deletedAt: null },
    select: studentSelect,
    orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
  })
}

export async function getStudent(studentId: string, schoolId: string) {
  'use cache'
  cacheTag(CACHE.STUDENT(schoolId, studentId))
  cacheLife(CACHE.STUDENT.life)

  return prisma.student.findFirst({
    where: { id: studentId, schoolId, deletedAt: null },
    select: studentSelect,
  })
}

/** Dernier matricule d'un préfixe, soft-deleted inclus (un matricule n'est jamais réattribué). Non caché : sert à écrire. */
export async function getLastMatricule(schoolId: string, prefix: string) {
  const last = await prisma.student.findFirst({
    where: { schoolId, matricule: { startsWith: prefix } },
    select: { matricule: true },
    orderBy: { matricule: 'desc' },
  })
  return last?.matricule ?? null
}
