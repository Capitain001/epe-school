import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { validateInstallmentsTotal } from '@/services/student-fee/policy'
import { findStudentFeeNetDue } from '@/services/student-fee/server'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import type { SetFeeInstallmentsOutput } from '../validation'

/**
 * Définit l'échéancier d'un `StudentFee` en UNE transaction.
 * Refuse si Σ échéances ≠ `amountDue - discount` ou si des paiements sont déjà imputés sur les échéances existantes.
 */
export async function setFeeInstallments(schoolId: string, input: SetFeeInstallmentsOutput) {
  const fee = await findStudentFeeNetDue(input.studentFeeId, schoolId)
  if (!fee) throw new AppError({ message: 'Frais élève introuvable', code: ERROR_CODES.NOT_FOUND })

  const verdict = validateInstallmentsTotal(fee.netDue, input.installments)
  if (!verdict.ok) throw new AppError({ message: verdict.reason, code: ERROR_CODES.BAD_REQUEST })

  const created = await prisma.$transaction(async (tx) => {
    await tryConstraint(
      tx.feeInstallment.deleteMany({
        where: { schoolId, studentFeeId: input.studentFeeId },
      }),
    )

    return Promise.all(
      input.installments.map((item) =>
        tryConstraint(
          tx.feeInstallment.create({
            data: {
              schoolId,
              studentFeeId: input.studentFeeId,
              label: item.label,
              dueDate: item.dueDate,
              amount: item.amount,
            },
            select: { id: true, label: true, dueDate: true, amount: true },
          }),
        ),
      ),
    )
  })

  await invalidateEvent('FEE_INSTALLMENT_UPDATED', schoolId)
  return created.map((c) => ({ ...c, amount: Number(c.amount) }))
}
