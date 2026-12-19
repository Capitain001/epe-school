import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'
import type { Prisma } from '@/generated/prisma/client'
import { flattenStudentIdentity } from '../policy'
import { studentSelect } from './student.select'

export async function getStudents(schoolId: string) {
  'use cache'
  cacheTag(CACHE.STUDENT(schoolId))
  cacheLife(CACHE.STUDENT.life)

  const students = await prisma.student.findMany({
    where: { schoolId, deletedAt: null },
    select: studentSelect,
    orderBy: [{ user: { lastName: 'asc' } }, { user: { firstName: 'asc' } }],
  })
  return students.map(flattenStudentIdentity)
}

export async function getStudent(studentId: string, schoolId: string) {
  'use cache'
  cacheTag(CACHE.STUDENT(schoolId, studentId))
  cacheLife(CACHE.STUDENT.life)

  return findStudentRecord(prisma, studentId, schoolId)
}

/** Lecture non cachée d'un dossier avec son identité ; accepte le client d'une transaction. */
export async function findStudentRecord(client: Prisma.TransactionClient | typeof prisma, studentId: string, schoolId: string) {
  const student = await client.student.findFirst({
    where: { id: studentId, schoolId, deletedAt: null },
    select: studentSelect,
  })
  return student ? flattenStudentIdentity(student) : null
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

/** Personne du dossier et photo actuelle (non caché : sert à écrire). Scopé école, dossiers supprimés exclus. */
export async function findStudentPerson(studentId: string, schoolId: string) {
  const student = await prisma.student.findFirst({
    where: { id: studentId, schoolId, deletedAt: null },
    select: { user: { select: { id: true, avatarUrl: true } } },
  })
  return student?.user ?? null
}

/** Rattachement d'une pièce jointe (T2a) : l'objet existe-t-il dans l'école ? Non caché : sert à écrire. */
export async function findStudentForDocument(id: string, schoolId: string) {
  return prisma.student.findFirst({
    where: { id, schoolId, deletedAt: null },
    select: { id: true },
  })
}
