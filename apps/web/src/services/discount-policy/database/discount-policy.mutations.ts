import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import { validateDiscountPolicy } from '../policy'
import type { CreateDiscountPolicyOutput, UpdateDiscountPolicyDataOutput } from '../validation'

export async function createDiscountPolicy(data: CreateDiscountPolicyOutput & { schoolId: string }) {
  const verdict = validateDiscountPolicy(data)
  if (!verdict.ok) throw new AppError({ message: verdict.reason, code: ERROR_CODES.BAD_REQUEST })

  const policy = await tryConstraint(
    prisma.discountPolicy.create({
      data,
      select: { id: true, name: true, kind: true, value: true },
    }),
  )

  await invalidateEvent('DISCOUNT_POLICY_CREATED', data.schoolId)
  return { ...policy, value: Number(policy.value) }
}

export async function updateDiscountPolicy(
  discountPolicyId: string,
  schoolId: string,
  data: UpdateDiscountPolicyDataOutput,
) {
  const current = await prisma.discountPolicy.findFirst({
    where: { id: discountPolicyId, schoolId, deletedAt: null },
    select: { kind: true, value: true },
  })
  if (!current) throw new AppError({ message: 'Politique de remise introuvable', code: ERROR_CODES.NOT_FOUND })

  const verdict = validateDiscountPolicy({
    kind: data.kind ?? current.kind,
    value: data.value ?? Number(current.value),
  })
  if (!verdict.ok) throw new AppError({ message: verdict.reason, code: ERROR_CODES.BAD_REQUEST })

  const policy = await tryConstraint(
    prisma.discountPolicy.update({
      where: { id: discountPolicyId, schoolId, deletedAt: null },
      data,
      select: { id: true, name: true, kind: true, value: true },
    }),
  )

  await invalidateEvent('DISCOUNT_POLICY_UPDATED', schoolId, discountPolicyId)
  return { ...policy, value: Number(policy.value) }
}

export async function removeDiscountPolicy(discountPolicyId: string, schoolId: string) {
  await tryConstraint(
    prisma.discountPolicy.update({
      where: { id: discountPolicyId, schoolId, deletedAt: null },
      data: { deletedAt: new Date() },
      select: { id: true },
    }),
  )

  await invalidateEvent('DISCOUNT_POLICY_REMOVED', schoolId, discountPolicyId)
  return { id: discountPolicyId }
}
