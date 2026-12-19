import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'

const councilSelect = {
  id: true,
  classroomId: true,
  termId: true,
  heldAt: true,
  isClosed: true,
  minutes: true,
  classroom: { select: { id: true, name: true } },
  term: { select: { id: true, name: true } },
  _count: { select: { decisions: true } },
} as const

export async function getClassCouncils(schoolId: string, termId?: string) {
  'use cache'
  cacheTag(CACHE.CLASS_COUNCIL(schoolId))
  cacheLife(CACHE.CLASS_COUNCIL.life)

  return prisma.classCouncil.findMany({
    where: { schoolId, ...(termId ? { termId } : {}) },
    select: councilSelect,
    orderBy: [{ classroom: { name: 'asc' } }],
  })
}

export async function findClassCouncilStatus(
  client: Prisma.TransactionClient | typeof prisma,
  schoolId: string,
  where: { councilId?: string; classroomId?: string; termId?: string },
) {
  return client.classCouncil.findFirst({
    where: {
      schoolId,
      ...(where.councilId ? { id: where.councilId } : {}),
      ...(where.classroomId ? { classroomId: where.classroomId } : {}),
      ...(where.termId ? { termId: where.termId } : {}),
    },
    select: { id: true, isClosed: true, classroomId: true, termId: true },
  })
}

/** Rattachement d'une pièce jointe (T2a) : l'objet existe-t-il dans l'école ? Non caché : sert à écrire. */
export async function findClassCouncilForDocument(id: string, schoolId: string) {
  return prisma.classCouncil.findFirst({
    where: { id, schoolId },
    select: { id: true },
  })
}
