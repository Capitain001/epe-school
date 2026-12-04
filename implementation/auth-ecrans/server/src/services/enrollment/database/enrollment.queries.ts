import { prisma } from '@/lib/prisma'

export async function getEnrollmentForAttendance(schoolId: string, enrollmentId: string) {
  return prisma.enrollment.findFirst({
    where: { id: enrollmentId, schoolId, deletedAt: null },
    select: { classroomId: true, enrolledAt: true, leftAt: true },
  })
}

export async function getActiveEnrollmentsByClassrooms(schoolId: string, classroomIds: string[]) {
  return prisma.enrollment.findMany({
    where: { schoolId, classroomId: { in: classroomIds }, status: 'ACTIVE', deletedAt: null },
    select: {
      id: true, classroomId: true,
      student: { select: { firstName: true, lastName: true, matricule: true } },
    },
  })
}
