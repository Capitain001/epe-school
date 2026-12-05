'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { createAcademicYear, setCurrentAcademicYear } from '../database'
import { isAcademicYearPeriodValid } from '../policy'
import {
  createAcademicYearSchema,
  setCurrentAcademicYearSchema,
  type CreateAcademicYearInput,
  type SetCurrentAcademicYearInput,
} from '../validation'

export async function createAcademicYearAction(input: CreateAcademicYearInput) {
  const auth = await authAccess({ roles: ['ADMIN', 'DIRECTOR'] })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createAcademicYearSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }
  if (!isAcademicYearPeriodValid(parsed.output.startDate, parsed.output.endDate)) {
    return { error: 'La date de fin doit suivre la date de début' }
  }

  try {
    return { data: await createAcademicYear({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function setCurrentAcademicYearAction(input: SetCurrentAcademicYearInput) {
  const auth = await authAccess({ roles: ['ADMIN', 'DIRECTOR'] })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(setCurrentAcademicYearSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    return {
      data: await setCurrentAcademicYear(parsed.output.academicYearId, auth.data.schoolId),
    }
  } catch (error) {
    return buildError(error)
  }
}
