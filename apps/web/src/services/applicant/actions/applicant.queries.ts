'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { getApplicant, getApplicants } from '../database'
import { applicantFilterSchema, applicantIdSchema } from '../validation'

export async function getApplicantsAction(academicYearId?: string) {
  const auth = await authAccess({ permission: { resource: 'APPLICANT', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const filter = v.safeParse(applicantFilterSchema, academicYearId)
  if (!filter.success) return { error: filter.issues[0]?.message ?? 'Données invalides' }

  try {
    return { data: await getApplicants(auth.data.schoolId, filter.output) }
  } catch (error) {
    return buildError(error)
  }
}

export async function getApplicantAction(applicantId: string) {
  const auth = await authAccess({ permission: { resource: 'APPLICANT', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(applicantIdSchema, applicantId)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    return { data: await getApplicant(parsed.output, auth.data.schoolId) }
  } catch (error) {
    return buildError(error)
  }
}
