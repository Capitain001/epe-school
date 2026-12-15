'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { blockMember, unblockMember } from '@/modules/member-access/manageAccess'
import { memberIdSchema, type MemberIdInput } from '../validation'

async function changeMemberBlockedState(input: MemberIdInput, block: boolean) {
  const auth = await authAccess({ permission: { resource: 'USER', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(memberIdSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const { userId } = parsed.output
    const data = block
      ? await blockMember(auth.data.user.id, auth.data.schoolId, userId)
      : await unblockMember(auth.data.schoolId, userId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'USER',
      resourceId: userId,
      details: { event: block ? 'MEMBER_BLOCKED' : 'MEMBER_UNBLOCKED' },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function blockMemberAction(input: MemberIdInput) {
  return changeMemberBlockedState(input, true)
}

export async function unblockMemberAction(input: MemberIdInput) {
  return changeMemberBlockedState(input, false)
}
