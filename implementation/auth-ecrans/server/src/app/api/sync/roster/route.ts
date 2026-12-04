import { authAccess } from '@/services/auth'
import { getTeacherTimetableSlots } from '@/services/timetable-slot/server'
import { getActiveEnrollmentsByClassrooms } from '@/services/enrollment/server'

export async function GET() {
  const auth = await authAccess({ ownershipRoles: ['TEACHER'], roles: ['TEACHER'] })
  if (!auth.data) return Response.json({ error: auth.error }, { status: auth.status })
  const { schoolId, user } = auth.data

  const slots = await getTeacherTimetableSlots(schoolId, user.id)
  const classroomIds = [...new Set(slots.map((s) => s.classroomId))]
  const enrollments = await getActiveEnrollmentsByClassrooms(schoolId, classroomIds)

  return Response.json({
    schoolId,
    slots: slots.map(({ classroom, subject, ...slot }) => ({
      ...slot, classroomName: classroom.name, subjectName: subject.name,
    })),
    enrollments: enrollments.map(({ student, ...enrollment }) => ({ ...enrollment, ...student })),
  })
}
