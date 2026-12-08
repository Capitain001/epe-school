'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { getTerms } from '@/services/term/server'
import { buildError } from '@/utils/server/error'
import { createAcademicYear, getAcademicYears, setCurrentAcademicYear, updateAcademicYear } from '../database'
import { areTermsWithinAcademicYear, getAcademicYearName, isAcademicYearPeriodValid } from '../policy'
import {
  createAcademicYearSchema,
  setCurrentAcademicYearSchema,
  updateAcademicYearSchema,
  type CreateAcademicYearInput,
  type SetCurrentAcademicYearInput,
  type UpdateAcademicYearInput,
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
    const { suffix, ...period } = parsed.output
    return {
      data: await createAcademicYear({
        ...period,
        name: getAcademicYearName(period.startDate, period.endDate, suffix),
        schoolId: auth.data.schoolId,
      }),
    }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateAcademicYearAction(input: UpdateAcademicYearInput) {
  const auth = await authAccess({ roles: ['ADMIN', 'DIRECTOR'] })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateAcademicYearSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }
  if (!isAcademicYearPeriodValid(parsed.output.data.startDate, parsed.output.data.endDate)) {
    return { error: 'La date de fin doit suivre la date de début' }
  }

  try {
    const { suffix, ...period } = parsed.output.data
    const academicYear = (await getAcademicYears(auth.data.schoolId)).find(
      (year) => year.id === parsed.output.academicYearId,
    )
    if (!academicYear) return { error: 'Année scolaire introuvable' }

    const terms = await getTerms(auth.data.schoolId, parsed.output.academicYearId)
    if (!areTermsWithinAcademicYear(terms, period)) {
      return { error: 'Les dates doivent inclure toutes les périodes déjà définies.' }
    }

    return {
      data: await updateAcademicYear(
        parsed.output.academicYearId,
        auth.data.schoolId,
        {
          ...period,
          name: getAcademicYearName(period.startDate, period.endDate, suffix),
        },
      ),
    }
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
