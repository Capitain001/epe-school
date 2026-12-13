'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { buildError } from '@/utils/server/error'
import { getAcademicYears } from '@/services/academic-year/server'
import { createTerm, deleteTerm, getTerm, updateTerm } from '../database'
import { isTermPeriodValid, isTermWithinAcademicYear } from '../policy'
import {
  createTermSchema,
  removeTermSchema,
  updateTermSchema,
  type CreateTermInput,
  type RemoveTermInput,
  type UpdateTermInput,
} from '../validation'

function termPeriodError(
  period: { startDate: Date; endDate: Date },
  academicYear: { startDate: Date; endDate: Date },
) {
  if (!isTermPeriodValid(period.startDate, period.endDate)) return 'La date de fin doit suivre la date de début'
  if (!isTermWithinAcademicYear(period, academicYear)) return "La période doit être comprise dans l'année scolaire"
  return null
}

export async function createTermAction(input: CreateTermInput) {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'CREATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(createTermSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const academicYear = (await getAcademicYears(auth.data.schoolId)).find(
      (year) => year.id === parsed.output.academicYearId,
    )
    if (!academicYear) return { error: 'Année scolaire introuvable' }
    const periodError = termPeriodError(parsed.output, academicYear)
    if (periodError) return { error: periodError }

    return { data: await createTerm({ ...parsed.output, schoolId: auth.data.schoolId }) }
  } catch (error) {
    return buildError(error)
  }
}

export async function updateTermAction(input: UpdateTermInput) {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(updateTermSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const { termId, data } = parsed.output
    const current = await getTerm(termId, auth.data.schoolId)
    if (!current) return { error: 'Période introuvable' }
    const academicYear = (await getAcademicYears(auth.data.schoolId)).find(
      (year) => year.id === current.academicYearId,
    )
    if (!academicYear) return { error: 'Année scolaire introuvable' }
    const periodError = termPeriodError(
      { startDate: data.startDate ?? current.startDate, endDate: data.endDate ?? current.endDate },
      academicYear,
    )
    if (periodError) return { error: periodError }

    return { data: await updateTerm(parsed.output.termId, auth.data.schoolId, parsed.output.data) }
  } catch (error) {
    return buildError(error)
  }
}

export async function deleteTermAction(input: RemoveTermInput) {
  const auth = await authAccess({ permission: { resource: 'ACADEMIC_STRUCTURE', action: 'DELETE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(removeTermSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Données invalides' }

  try {
    const data = await deleteTerm(parsed.output.termId, auth.data.schoolId)
    logAuditAsync({
      userId: auth.data.user.id,
      schoolId: auth.data.schoolId,
      action: 'DELETE',
      resource: 'TERM', // AuditLog.resource est une String libre
      resourceId: data.id,
    })
    return { data }
  } catch (error) {
    return buildError(error)
  }
}
