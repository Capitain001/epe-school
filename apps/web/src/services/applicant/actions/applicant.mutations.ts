'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { admitApplicant } from '@/modules/admission/admitApplicant'
import { createApplicant, updateApplicant, updateApplicantStatus } from '../database'
import {
  admitApplicantSchema,
  createApplicantSchema,
  updateApplicantSchema,
  updateApplicantStatusSchema,
  type AdmitApplicantInput,
  type CreateApplicantInput,
  type UpdateApplicantInput,
  type UpdateApplicantStatusInput,
} from '../validation'

export async function createApplicantAction(input: CreateApplicantInput) {
  const auth = await authAccess({ permission: { resource: 'APPLICANT', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createApplicantSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await createApplicant({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateApplicantAction(input: UpdateApplicantInput) {
  const auth = await authAccess({ permission: { resource: 'APPLICANT', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateApplicantSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await updateApplicant(parsed.output.applicantId, auth.data.schoolId, parsed.output.data) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateApplicantStatusAction(input: UpdateApplicantStatusInput) {
  const auth = await authAccess({ permission: { resource: 'APPLICANT', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateApplicantStatusSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return {
      data: await updateApplicantStatus(parsed.output.applicantId, auth.data.schoolId, parsed.output.data),
    }
  } catch (error) {
    return buildError(error)
  }
}

export async function admitApplicantAction(input: AdmitApplicantInput) {
  const auth = await authAccess({ permission: { resource: 'APPLICANT', action: 'APPROVE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(admitApplicantSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await admitApplicant(auth.data.schoolId, parsed.output)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'UPDATE',
      resource: 'APPLICANT',
      resourceId: data.applicant.id,
      details: { event: 'ADMITTED', studentId: data.studentId, enrollmentId: data.enrollmentId, matricule: data.matricule },
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
