import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'

const decisionSelect = {
  id: true,
  councilId: true,
  enrollmentId: true,
  distinction: true,
  appreciation: true,
  enrollment: {
    select: {
      id: true,
      student: {
        select: {
          id: true,
          matricule: true,
          user: { select: { firstName: true, lastName: true } },
        },
      },
    },
  },
} as const

export async function getCouncilDecisions(schoolId: string, councilId: string) {
  'use cache'
  cacheTag(CACHE.COUNCIL_DECISION(schoolId))
  cacheLife(CACHE.COUNCIL_DECISION.life)

  return prisma.councilDecision.findMany({
    where: { schoolId, councilId },
    select: decisionSelect,
    orderBy: [{ enrollment: { student: { user: { lastName: 'asc' } } } }],
  })
}

export async function findCouncilDecisionForReport(
  client: Prisma.TransactionClient | typeof prisma,
  schoolId: string,
  councilId: string,
  enrollmentId: string,
) {
  return client.councilDecision.findFirst({
    where: { schoolId, councilId, enrollmentId },
    select: { distinction: true, appreciation: true },
  })
}
