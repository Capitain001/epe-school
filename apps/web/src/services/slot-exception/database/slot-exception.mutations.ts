import { ERRORS, ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { isTeacherActive } from '@/services/teacher/server'
import { getTimePeriodForSlot } from '@/services/time-period/server'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import { validateSlotExceptionShape } from '../policy'
import type { CreateSlotExceptionOutput } from '../validation'

const slotExceptionMutationSelect = {
  id: true,
  slotId: true,
  date: true,
  kind: true,
} as const

export async function createSlotException(data: CreateSlotExceptionOutput & { schoolId: string }) {
  const verdict = validateSlotExceptionShape(data)
  if (!verdict.ok) {
    throw new AppError({ message: verdict.reason, code: ERROR_CODES.BAD_REQUEST })
  }

  if (data.substituteTeacherId && !(await isTeacherActive(data.substituteTeacherId, data.schoolId))) {
    throw new AppError({ message: 'Enseignant remplaçant introuvable', code: ERROR_CODES.NOT_FOUND })
  }

  if (data.periodId) {
    const period = await getTimePeriodForSlot(data.periodId, data.schoolId)
    if (!period) throw new AppError({ message: ERRORS.TIMETABLE.PERIOD_NOT_FOUND, code: ERROR_CODES.NOT_FOUND })
    if (period.isBreak) throw new AppError({ message: ERRORS.TIMETABLE.BREAK_PERIOD, code: ERROR_CODES.BAD_REQUEST })
  }

  const record = await tryConstraint(
    prisma.slotException.create({ data, select: slotExceptionMutationSelect }),
  )

  await invalidateEvent('SLOT_EXCEPTION_CREATED', data.schoolId)
  return record
}

export async function deleteSlotException(slotExceptionId: string, schoolId: string) {
  await tryConstraint(
    prisma.slotException.delete({ where: { id: slotExceptionId, schoolId }, select: { id: true } }),
  )

  await invalidateEvent('SLOT_EXCEPTION_DELETED', schoolId, slotExceptionId)
  return { id: slotExceptionId }
}
