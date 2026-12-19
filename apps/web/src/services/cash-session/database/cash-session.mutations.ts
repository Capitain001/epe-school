import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { computeCashClosure } from '../policy'
import type { CloseCashSessionDataOutput, OpenCashSessionOutput } from '../validation'

export async function openCashSession(
  schoolId: string,
  cashierId: string,
  input: OpenCashSessionOutput,
) {
  const created = await prisma.$transaction(async (tx) => {
    const existing = await tx.cashSession.findFirst({
      where: { schoolId, cashierId, closedAt: null },
      select: { id: true },
    })
    if (existing) {
      throw new AppError({
        message: 'Une session de caisse est déjà ouverte pour ce caissier.',
        code: ERROR_CODES.CONFLICT,
      })
    }

    try {
      return await tx.cashSession.create({
        data: {
          schoolId,
          cashierId,
          initialBalance: input.initialBalance,
          notes: input.notes || null,
        },
        select: {
          id: true,
          cashierId: true,
          openedAt: true,
          closedAt: true,
          initialBalance: true,
          notes: true,
        },
      })
    } catch (error: unknown) {
      if (typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === 'P2002') {
        throw new AppError({
          message: 'Une session de caisse est déjà ouverte pour ce caissier.',
          code: ERROR_CODES.CONFLICT,
        })
      }
      throw error
    }
  })

  invalidateEvent('CASH_SESSION_OPENED', schoolId)
  return {
    ...created,
    initialBalance: Number(created.initialBalance),
  }
}

export async function closeCashSession(
  cashSessionId: string,
  schoolId: string,
  input: CloseCashSessionDataOutput,
) {
  const closed = await prisma.$transaction(async (tx) => {
    const session = await tx.cashSession.findFirst({
      where: { id: cashSessionId, schoolId },
      select: {
        id: true,
        cashierId: true,
        openedAt: true,
        closedAt: true,
        initialBalance: true,
        notes: true,
      },
    })
    if (!session) {
      throw new AppError({
        message: 'Session de caisse introuvable.',
        code: ERROR_CODES.NOT_FOUND,
      })
    }
    if (session.closedAt !== null) {
      throw new AppError({
        message: 'Cette session de caisse est déjà clôturée et immuable.',
        code: ERROR_CODES.CONFLICT,
      })
    }

    const cashPayments = await tx.payment.findMany({
      where: {
        schoolId,
        cashSessionId: session.id,
        method: 'CASH',
        canceledAt: null,
      },
      select: { amount: true, method: true, canceledAt: true },
    })

    const closure = computeCashClosure(
      Number(session.initialBalance),
      cashPayments.map((p) => ({
        amount: Number(p.amount),
        method: p.method,
        isCanceled: p.canceledAt !== null,
      })),
      input.finalActualBalance,
    )

    const trimmedNotes = input.notes?.trim() ?? ''
    if (closure.difference !== 0 && trimmedNotes.length === 0) {
      throw new AppError({
        message: 'Une note justificative est obligatoire lorsque l’écart de caisse est non nul.',
        code: ERROR_CODES.BAD_REQUEST,
      })
    }

    const updated = await tx.cashSession.update({
      where: { id: session.id },
      data: {
        closedAt: new Date(),
        finalTheoreticalBalance: closure.theoreticalBalance,
        finalActualBalance: closure.actualBalance,
        difference: closure.difference,
        notes: trimmedNotes || session.notes,
      },
      select: {
        id: true,
        cashierId: true,
        openedAt: true,
        closedAt: true,
        initialBalance: true,
        finalTheoreticalBalance: true,
        finalActualBalance: true,
        difference: true,
        notes: true,
      },
    })

    return {
      ...updated,
      initialBalance: Number(updated.initialBalance),
      finalTheoreticalBalance: Number(updated.finalTheoreticalBalance),
      finalActualBalance: Number(updated.finalActualBalance),
      difference: Number(updated.difference),
      cashReceiptsTotal: closure.cashReceiptsTotal,
    }
  })

  invalidateEvent('CASH_SESSION_CLOSED', schoolId, cashSessionId)
  return closed
}
