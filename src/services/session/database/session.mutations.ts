import { prisma } from '@/lib/prisma'

/** L'appartenance à l'école doit avoir été vérifiée par l'appelant. */
export async function updateSessionActiveSchool(sessionId: string, userId: string, schoolId: string) {
  await prisma.session.update({
    where: { id: sessionId, userId },
    data: { activeSchoolId: schoolId },
    select: { id: true },
  })
}
