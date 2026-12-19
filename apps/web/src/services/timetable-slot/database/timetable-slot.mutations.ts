import { ERRORS, ERROR_CODES } from '@/config'
import { prisma } from '@/lib/prisma'
import { invalidateEvent } from '@/cache/server/graph'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import { isClassroomActive } from '@/services/classroom/server'
import { isTeacherActive } from '@/services/teacher/server'
import { getTimePeriodForSlot } from '@/services/time-period/server'
import { findSlotConflicts, isValidRange, type SlotShape } from '../policy'
import type { CreateTimetableSlotOutput, UpdateTimetableSlotOutput } from '../validation'
import type { Prisma } from '@/generated/prisma/client'

const slotSelect = { id: true } as const
const shapeSelect = {
  dayOfWeek: true,
  periodId: true,
  period: { select: { startTime: true, endTime: true } },
  classroomId: true,
  teacherId: true,
  roomId: true,
} as const

const conflictMessage = {
  CLASS: ERRORS.TIMETABLE.OVERLAP_CLASS,
  TEACHER: ERRORS.TIMETABLE.OVERLAP_TEACHER,
  ROOM: ERRORS.TIMETABLE.OVERLAP_ROOM,
} as const

/**
 * Existence de la classe, de l'enseignant et de la période (non pause). À faire AVANT la transaction :
 * sur le hub (PGlite, une seule connexion) une requête hors `tx` lancée dans une transaction ouverte
 * attend la fin de cette transaction et bloque jusqu'au délai.
 */
async function assertReferencesActive(
  schoolId: string,
  refs: { teacherId?: string; classroomId?: string; periodId?: string },
) {
  if (refs.teacherId && !(await isTeacherActive(refs.teacherId, schoolId))) {
    throw new AppError({ message: 'Enseignant introuvable', code: ERROR_CODES.NOT_FOUND })
  }
  if (refs.classroomId && !(await isClassroomActive(refs.classroomId, schoolId))) {
    throw new AppError({ message: 'Classe introuvable', code: ERROR_CODES.NOT_FOUND })
  }
  if (refs.periodId) {
    const period = await getTimePeriodForSlot(refs.periodId, schoolId)
    if (!period) throw new AppError({ message: ERRORS.TIMETABLE.PERIOD_NOT_FOUND, code: ERROR_CODES.NOT_FOUND })
    if (period.isBreak) throw new AppError({ message: ERRORS.TIMETABLE.BREAK_PERIOD, code: ERROR_CODES.BAD_REQUEST })
    return period
  }
  return null
}

/**
 * Aucune contrainte SQL ne l'interdit : la classe, l'enseignant et la salle ne peuvent pas avoir deux cours
 * qui se chevauchent. Le verrou (par école, levé à la fin de la transaction) sérialise les écritures
 * concurrentes pour que deux créneaux conflictuels ne passent pas ensemble le contrôle. N'utilise que `tx`.
 */
async function assertSlotAvailable(
  tx: Prisma.TransactionClient,
  schoolId: string,
  candidate: SlotShape,
  excludeSlotId?: string,
) {
  if (!isValidRange(candidate.startTime, candidate.endTime)) {
    throw new AppError({ message: ERRORS.TIMETABLE.INVALID_RANGE, code: ERROR_CODES.BAD_REQUEST })
  }

  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`timetable:${schoolId}`}))`

  const sameDay = await tx.timetableSlot.findMany({
    where: {
      schoolId,
      deletedAt: null,
      isActive: true,
      dayOfWeek: candidate.dayOfWeek,
      ...(excludeSlotId ? { id: { not: excludeSlotId } } : {}),
    },
    select: shapeSelect,
  })
  const existingShapes: SlotShape[] = sameDay.map((s) => ({
    dayOfWeek: s.dayOfWeek,
    startTime: s.period.startTime,
    endTime: s.period.endTime,
    classroomId: s.classroomId,
    teacherId: s.teacherId,
    roomId: s.roomId,
  }))
  const [conflict] = findSlotConflicts(candidate, existingShapes)
  if (conflict) throw new AppError({ message: conflictMessage[conflict], code: ERROR_CODES.CONFLICT })
}

export async function createTimetableSlot(data: CreateTimetableSlotOutput & { schoolId: string }) {
  const { schoolId } = data
  const period = await assertReferencesActive(schoolId, data)
  if (!period) throw new AppError({ message: ERRORS.TIMETABLE.PERIOD_NOT_FOUND, code: ERROR_CODES.NOT_FOUND })

  const slot = await prisma.$transaction(async (tx) => {
    await assertSlotAvailable(tx, schoolId, {
      dayOfWeek: data.dayOfWeek,
      startTime: period.startTime,
      endTime: period.endTime,
      classroomId: data.classroomId,
      teacherId: data.teacherId,
      roomId: data.roomId ?? null,
    })
    return tryConstraint(tx.timetableSlot.create({ data, select: slotSelect }))
  })

  await invalidateEvent('TIMETABLE_SLOT_CREATED', schoolId)
  return slot
}

export async function updateTimetableSlot(slotId: string, schoolId: string, data: UpdateTimetableSlotOutput['data']) {
  const nextPeriod = await assertReferencesActive(schoolId, data)

  const slot = await prisma.$transaction(async (tx) => {
    const current = await tx.timetableSlot.findFirst({
      where: { id: slotId, schoolId, deletedAt: null },
      select: shapeSelect,
    })
    if (!current) throw new AppError({ message: ERRORS.DB.NOT_FOUND, code: ERROR_CODES.NOT_FOUND })

    const period = nextPeriod ?? current.period
    const merged: SlotShape = {
      dayOfWeek: data.dayOfWeek ?? current.dayOfWeek,
      startTime: period.startTime,
      endTime: period.endTime,
      classroomId: data.classroomId ?? current.classroomId,
      teacherId: data.teacherId ?? current.teacherId,
      roomId: data.roomId === undefined ? current.roomId : data.roomId,
    }
    await assertSlotAvailable(tx, schoolId, merged, slotId)
    return tryConstraint(
      tx.timetableSlot.update({ where: { id: slotId, schoolId, deletedAt: null }, data, select: slotSelect }),
    )
  })

  await invalidateEvent('TIMETABLE_SLOT_UPDATED', schoolId, slotId)
  return slot
}

/** Soft delete : les pointages déjà saisis sur ce créneau gardent leur référence. */
export async function removeTimetableSlot(slotId: string, schoolId: string) {
  await tryConstraint(
    prisma.timetableSlot.update({
      where: { id: slotId, schoolId, deletedAt: null },
      data: { deletedAt: new Date() },
      select: slotSelect,
    }),
  )

  await invalidateEvent('TIMETABLE_SLOT_REMOVED', schoolId, slotId)
  return { id: slotId }
}
