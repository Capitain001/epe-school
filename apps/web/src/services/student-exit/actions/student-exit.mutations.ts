'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError, validationError } from '@/utils/server/error'
import { recordStudentExit } from '@/modules/admission/recordStudentExit'
import { createStudentExitSchema, type CreateStudentExitInput } from '../validation'

export async function createStudentExitAction(input: CreateStudentExitInput) {
  const auth = await authAccess({ permission: { resource: 'STUDENT', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createStudentExitSchema, input)
  if (!parsed.success) return validationError(parsed.issues[0]?.message, 'Données invalides')

  try {
    const data = await recordStudentExit(auth.data.schoolId, auth.data.user.id, parsed.output)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'STUDENT_EXIT',
      resourceId: data.exit.id,
      details: {
        studentId: parsed.output.studentId,
        reason: parsed.output.reason,
        studentStatus: data.studentStatus,
        closedEnrollmentsCount: data.closedEnrollmentsCount,
      },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
