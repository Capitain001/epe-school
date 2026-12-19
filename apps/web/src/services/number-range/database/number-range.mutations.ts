import { invalidateEvent } from '@/cache/server/graph'
import type { NumberSequenceKind, Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { tryConstraint } from '@/utils/server/prisma'
import { DEFAULT_RANGE_SIZE } from '../constants'
import { computeNextRangeBounds, formatRangeNumber, isRangeExhausted, remainingInRange } from '../policy'
import type { ConsumeNumberRangeOutput, IssueNumberRangeOutput } from '../validation'

const rangeSelect = {
  id: true,
  sequence: true,
  deviceId: true,
  fromValue: true,
  toValue: true,
  nextValue: true,
  issuedAt: true,
} as const

async function issueRangeInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  sequence: NumberSequenceKind,
  deviceId: string,
  size: number,
) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`number-range:${schoolId}:${sequence}`}))`
  const highest = await tx.numberRange.findFirst({
    where: { schoolId, sequence },
    select: { toValue: true },
    orderBy: { toValue: 'desc' },
  })
  const { fromValue, toValue } = computeNextRangeBounds(highest?.toValue ?? 0, size)
  return tryConstraint(
    tx.numberRange.create({
      data: { schoolId, sequence, deviceId, fromValue, toValue, nextValue: fromValue },
      select: rangeSelect,
    }),
  )
}

/** Attribue une nouvelle plage disjointe à un appareil ou hub (garanti par verrou + GiST 60_sync.sql). */
export async function issueNumberRange(data: IssueNumberRangeOutput & { schoolId: string }) {
  const size = data.size ?? DEFAULT_RANGE_SIZE[data.sequence]
  const range = await prisma.$transaction((tx) =>
    issueRangeInTx(tx, data.schoolId, data.sequence, data.deviceId, size),
  )

  await invalidateEvent('NUMBER_RANGE_ISSUED', data.schoolId)
  return { ...range, remaining: remainingInRange(range) }
}

/**
 * Tire le prochain numéro dans la plage active de l'appareil.
 * Repli automatique en cas d'épuisement : alloue une nouvelle plage dans la même transaction.
 */
export async function consumeNextFromRange(data: ConsumeNumberRangeOutput & { schoolId: string }) {
  const autoSize = data.autoIssueSize ?? DEFAULT_RANGE_SIZE[data.sequence]

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`number-range:${data.schoolId}:${data.sequence}`}))`

    const candidates = await tx.numberRange.findMany({
      where: { schoolId: data.schoolId, sequence: data.sequence, deviceId: data.deviceId },
      select: rangeSelect,
      orderBy: { fromValue: 'asc' },
    })

    let active = candidates.find((r) => !isRangeExhausted(r))
    let autoIssued = false
    if (!active) {
      active = await issueRangeInTx(tx, data.schoolId, data.sequence, data.deviceId, autoSize)
      autoIssued = true
    }

    const value = active.nextValue
    const updated = await tryConstraint(
      tx.numberRange.update({
        where: { id: active.id },
        data: { nextValue: value + 1 },
        select: rangeSelect,
      }),
    )

    return {
      rangeId: updated.id,
      value,
      formatted: formatRangeNumber(data.sequence, new Date().getFullYear(), value),
      remaining: remainingInRange(updated),
      autoIssued,
    }
  })

  await invalidateEvent('NUMBER_RANGE_CONSUMED', data.schoolId)
  return result
}
