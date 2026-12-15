'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { blockDevice, unblockDevice } from '@/modules/member-access/manageAccess'
import { userDeviceIdSchema, type UserDeviceIdInput } from '../validation'

async function changeDeviceBlockedState(input: UserDeviceIdInput, block: boolean) {
  const auth = await authAccess({ permission: { resource: 'USER', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(userDeviceIdSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const { deviceId } = parsed.output
    const data = block
      ? await blockDevice(auth.data.user.id, auth.data.schoolId, deviceId)
      : await unblockDevice(auth.data.schoolId, deviceId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'USER_DEVICE',
      resourceId: data.id,
      details: { event: block ? 'DEVICE_BLOCKED' : 'DEVICE_UNBLOCKED' },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function blockUserDeviceAction(input: UserDeviceIdInput) {
  return changeDeviceBlockedState(input, true)
}

export async function unblockUserDeviceAction(input: UserDeviceIdInput) {
  return changeDeviceBlockedState(input, false)
}
