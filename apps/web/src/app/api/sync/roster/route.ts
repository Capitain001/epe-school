import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { handleCorsPreflight, withCorsHeaders } from '@/lib/cors'
import { getTeacherTimetableSlots } from '@/services/timetable-slot/server'
import { getActiveEnrollmentsByClassrooms } from '@/services/enrollment/server'
import { getAttendanceForRosterDate } from '@/services/attendance/server'
import { getSchoolTimezone } from '@/services/school/server'
import { getTodayInTimezone } from '@/services/attendance/policy'

const dateSchema = v.pipe(v.string(), v.isoDate('Date invalide'))
const cors = { methods: 'GET, OPTIONS' }

export async function OPTIONS(request: Request) {
  return handleCorsPreflight(request, cors)
}

export async function GET(request: Request) {
  const res = (body: unknown, status = 200) => withCorsHeaders(request, Response.json(body, { status }), cors)
  const auth = await authAccess({ ownershipRoles: ['TEACHER'], roles: ['TEACHER'] })
  if (!auth.data) return res({ error: auth.error }, auth.status)
  const { schoolId, user } = auth.data

  const requestedDate = new URL(request.url).searchParams.get('date')
  const date = requestedDate ?? getTodayInTimezone(await getSchoolTimezone(schoolId))
  const parsedDate = v.safeParse(dateSchema, date)
  if (!parsedDate.success) return res({ error: 'Date invalide' }, 400)

  const slots = await getTeacherTimetableSlots(schoolId, user.id)
  const classroomIds = [...new Set(slots.map((s) => s.classroomId))]
  const enrollments = await getActiveEnrollmentsByClassrooms(schoolId, classroomIds)
  const attendance = await getAttendanceForRosterDate(
    schoolId,
    enrollments.map((enrollment) => enrollment.id),
    slots.map((slot) => slot.id),
    date,
  )

  return res({
    schoolId,
    date,
    slots: slots.map(({ classroom, subject, period, ...slot }) => ({
      ...slot,
      startTime: period.startTime,
      endTime: period.endTime,
      classroomName: classroom.name,
      subjectName: subject.name,
    })),
    enrollments: enrollments.map(({ student, ...enrollment }) => ({ ...enrollment, ...student })),
    attendance: attendance.map((record) => ({
      ...record,
      date: record.date.toISOString().slice(0, 10),
      updatedAt: record.updatedAt.toISOString(),
    })),
  })
}
