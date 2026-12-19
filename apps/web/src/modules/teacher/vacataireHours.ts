import 'server-only'
import * as v from 'valibot'
import { prisma } from '@/lib/prisma'
import { computeVacataireHours } from './vacataireHoursPolicy'

export const vacataireHoursQuerySchema = v.object({
  month: v.pipe(v.string(), v.regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Mois invalide (AAAA-MM attendu)')),
  onlyVacataire: v.optional(v.boolean()),
})

export type VacataireHoursQueryInput = v.InferInput<typeof vacataireHoursQuerySchema>
export type VacataireHoursQueryOutput = v.InferOutput<typeof vacataireHoursQuerySchema>

export async function getVacataireHours(schoolId: string, input: VacataireHoursQueryOutput) {
  const [yStr, mStr] = input.month.split('-')
  const year = Number(yStr)
  const monthNum = Number(mStr)
  const start = new Date(Date.UTC(year, monthNum - 1, 1))
  const end = new Date(Date.UTC(year, monthNum, 1))

  const [teachers, slots, exceptions, lessonLogs] = await Promise.all([
    prisma.teacher.findMany({
      where: {
        schoolId,
        deletedAt: null,
        ...(input.onlyVacataire ? { employmentType: 'VACATAIRE' } : {}),
      },
      select: {
        id: true,
        employmentType: true,
        user: { select: { firstName: true, lastName: true } },
      },
    }),
    prisma.timetableSlot.findMany({
      where: { schoolId, deletedAt: null, isActive: true },
      select: {
        id: true,
        teacherId: true,
        dayOfWeek: true,
        period: { select: { startTime: true, endTime: true } },
      },
    }),
    prisma.slotException.findMany({
      where: { schoolId, date: { gte: start, lt: end } },
      select: {
        slotId: true,
        date: true,
        kind: true,
        substituteTeacherId: true,
        period: { select: { startTime: true, endTime: true } },
      },
    }),
    prisma.lessonLog.findMany({
      where: { schoolId, date: { gte: start, lt: end } },
      select: { slotId: true, date: true },
    }),
  ])

  const rows = computeVacataireHours({
    month: input.month,
    teachers: teachers.map((t) => ({
      id: t.id,
      name: `${t.user.lastName.toUpperCase()} ${t.user.firstName}`,
      employmentType: t.employmentType,
    })),
    slots: slots.map((s) => ({
      id: s.id,
      teacherId: s.teacherId,
      dayOfWeek: s.dayOfWeek,
      startTime: s.period.startTime,
      endTime: s.period.endTime,
    })),
    exceptions: exceptions.map((ex) => ({
      slotId: ex.slotId,
      date: ex.date.toISOString().slice(0, 10),
      kind: ex.kind,
      substituteTeacherId: ex.substituteTeacherId,
      movedStartTime: ex.period?.startTime ?? null,
      movedEndTime: ex.period?.endTime ?? null,
    })),
    lessonLogs: lessonLogs.map((l) => ({
      slotId: l.slotId,
      date: l.date.toISOString().slice(0, 10),
    })),
  })

  return { month: input.month, rows }
}
