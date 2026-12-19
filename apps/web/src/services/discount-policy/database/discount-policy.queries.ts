import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const policySelect = {
  id: true,
  name: true,
  kind: true,
  value: true,
  createdAt: true,
} as const

export async function getDiscountPolicies(schoolId: string) {
  'use cache'
  cacheTag(CACHE.DISCOUNT_POLICY(schoolId))
  cacheLife(CACHE.DISCOUNT_POLICY.life)

  const rows = await prisma.discountPolicy.findMany({
    where: { schoolId, deletedAt: null },
    select: policySelect,
    orderBy: [{ name: 'asc' }],
  })
  return rows.map((r) => ({ ...r, value: Number(r.value) }))
}

export async function findActiveDiscountPolicy(discountPolicyId: string, schoolId: string) {
  const row = await prisma.discountPolicy.findFirst({
    where: { id: discountPolicyId, schoolId, deletedAt: null },
    select: { id: true, name: true, kind: true, value: true },
  })
  return row ? { ...row, value: Number(row.value) } : null
}
