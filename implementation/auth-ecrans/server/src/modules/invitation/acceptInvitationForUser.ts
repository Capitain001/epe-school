import 'server-only'
import { prisma } from '@/lib/prisma'
import { consumeInvitation } from '@/services/invitation/server'
import { activateUserSchool } from '@/services/user-school/server'
import { activateTeacher } from '@/services/teacher/server'
import { logAuditAsync } from '@/services/audit-log/server'
import type { UserRole } from '@/generated/prisma/client'

type Invitation = { schoolId: string; role: UserRole }

export async function acceptInvitationForUser(token: string, invitation: Invitation, userId: string) {
  const { schoolId, role } = invitation
  const accepted = await prisma.$transaction(async (tx) => {
    if (!(await consumeInvitation(tx, token))) return false
    await activateUserSchool(tx, { userId, schoolId, role })
    if (role === 'TEACHER') await activateTeacher(tx, userId, schoolId)
    return true
  })
  if (accepted) {
    logAuditAsync({ userId, schoolId, action: 'CREATE', resource: 'USER', resourceId: userId, details: { role } })
  }
  return accepted
}
