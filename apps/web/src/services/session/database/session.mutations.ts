import { prisma } from '@/lib/prisma'

/** L'appartenance à l'école doit avoir été vérifiée par l'appelant. */
export async function updateSessionActiveSchool(sessionId: string, userId: string, schoolId: string) {
  await prisma.session.update({
    where: { id: sessionId, userId },
    data: { activeSchoolId: schoolId },
    select: { id: true },
  })
}

/** Coupe des sessions : le jeton correspondant cesse immédiatement d'être accepté. */
export async function deleteAuthSessions(ids: string[]) {
  if (ids.length === 0) return 0
  const { count } = await prisma.session.deleteMany({ where: { id: { in: ids } } })
  return count
}
