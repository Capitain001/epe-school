'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError, validationError } from '@/utils/server/error'
import {
  enrollStudentsInBulk,
  enrollStudentsInBulkSchema,
  type EnrollStudentsInBulkInput,
} from '@/modules/admission/enrollStudentsInBulk'
import {
  promoteClassroom,
  promoteClassroomSchema,
  type PromoteClassroomInput,
} from '@/modules/admission/promoteClassroom'
import { changeEnrollmentClass, createEnrollment, withdrawEnrollment } from '../database'
import {
  changeEnrollmentClassSchema,
  createEnrollmentSchema,
  withdrawEnrollmentSchema,
  type ChangeEnrollmentClassInput,
  type CreateEnrollmentInput,
  type WithdrawEnrollmentInput,
} from '../validation'

export async function createEnrollmentAction(input: CreateEnrollmentInput) {
  const auth = await authAccess({ permission: { resource: 'ENROLLMENT', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createEnrollmentSchema, input)
  if (!parsed.success) return validationError(parsed.issues[0]?.message, 'Données invalides')

  try {
    return { data: await createEnrollment({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function changeEnrollmentClassAction(input: ChangeEnrollmentClassInput) {
  const auth = await authAccess({ permission: { resource: 'ENROLLMENT', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(changeEnrollmentClassSchema, input)
  if (!parsed.success) return validationError(parsed.issues[0]?.message, 'Données invalides')

  try {
    const data = await changeEnrollmentClass(parsed.output.enrollmentId, auth.data.schoolId, parsed.output.data.classroomId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'ENROLLMENT',
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function withdrawEnrollmentAction(input: WithdrawEnrollmentInput) {
  const auth = await authAccess({ permission: { resource: 'ENROLLMENT', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(withdrawEnrollmentSchema, input)
  if (!parsed.success) return validationError(parsed.issues[0]?.message, 'Données invalides')

  try {
    const data = await withdrawEnrollment(parsed.output.enrollmentId, auth.data.schoolId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'ENROLLMENT',
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function promoteClassroomAction(input: PromoteClassroomInput) {
  const auth = await authAccess({ permission: { resource: 'ENROLLMENT', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(promoteClassroomSchema, input)
  if (!parsed.success) return validationError(parsed.issues[0]?.message, 'Paramètres de réinscription invalides')

  try {
    const data = await promoteClassroom(auth.data.schoolId, parsed.output)
    if (!data.dryRun) {
      logAuditAsync({
        userId: auth.data.user.id,
        schoolId: auth.data.schoolId,
        action: 'CREATE',
        resource: 'ENROLLMENT',
        resourceId: parsed.output.sourceClassroomId,
        details: {
          action: 'PROMOTE_CLASSROOM',
          targetAcademicYearId: parsed.output.targetAcademicYearId,
          createdEnrollmentsCount: data.createdEnrollmentsCount,
          closedEnrollmentsCount: data.closedEnrollmentsCount,
          createdFeesCount: data.createdFeesCount,
        },
      })
    }
    return { data }
  } catch (error) {
    return buildError(error)
  }
}

export async function enrollStudentsInBulkAction(input: EnrollStudentsInBulkInput) {
  const auth = await authAccess({ permission: { resource: 'ENROLLMENT', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(enrollStudentsInBulkSchema, input)
  if (!parsed.success) return validationError(parsed.issues[0]?.message, 'Paramètres d’inscription en lot invalides')

  try {
    const data = await enrollStudentsInBulk(auth.data.schoolId, parsed.output)
    if (!data.dryRun) {
      logAuditAsync({
        userId: auth.data.user.id,
        schoolId: auth.data.schoolId,
        action: 'CREATE',
        resource: 'ENROLLMENT',
        resourceId: parsed.output.classroomId ?? auth.data.schoolId,
        details: {
          action: 'BULK_ENROLLMENT',
          movementType: data.movementType,
          entryDate: data.entryDate,
          generateFees: data.generateFees,
          createdEnrollmentsCount: data.createdEnrollmentsCount,
          createdFeesCount: data.createdFeesCount,
        },
      })
    }
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
