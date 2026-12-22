'use server'

import * as v from 'valibot'
import { ERROR_CODES } from '@/config'
import { authAccess } from '@/services/auth'
import { logAuditAsync } from '@/services/audit-log/server'
import { getUserPermissionsInSchool } from '@/services/user-function/server'
import { AppError, buildError, validationError } from '@/utils/server/error'
import {
  assertCanEditProfileFields,
  projectStudentProfileForViewer,
  resolveStudentProfilePermissions,
} from '../policy'
import { findStudentInfoRecord, upsertStudentInfoDetails } from '../server'
import {
  upsertStudentProfileDetailsSchema,
  type UpsertStudentProfileDetailsInput,
} from '../validation'

const studentIdSchema = v.pipe(v.string(), v.uuid('Identifiant invalide'))

/**
 * Lit les sections complémentaires de la fiche élève (`StudentInfo`), filtrées côté serveur
 * selon les droits `DOCUMENT_MEDICAL` (santé) et `DISCIPLINE` (notes confidentielles).
 */
export async function getStudentProfileDetailsAction(studentId: string) {
  const auth = await authAccess({ permission: { resource: 'STUDENT', action: 'READ' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(studentIdSchema, studentId)
  if (!parsed.success) return validationError(parsed.issues[0]?.message, 'Identifiant invalide')

  try {
    const granted = await getUserPermissionsInSchool(auth.data.schoolId, auth.data.user.id)
    const perms = resolveStudentProfilePermissions(auth.data.roles, granted)
    const raw = await findStudentInfoRecord(parsed.output, auth.data.schoolId)
    return { data: projectStudentProfileForViewer(raw, perms) }
  } catch (error) {
    return buildError(error)
  }
}

/**
 * Enregistre les informations complémentaires de la fiche élève.
 * Refuse côté serveur toute modification de `medicalInfo` sans `DOCUMENT_MEDICAL`
 * ou de `confidentialNotes` sans `DISCIPLINE`.
 */
export async function upsertStudentProfileDetailsAction(input: UpsertStudentProfileDetailsInput) {
  const auth = await authAccess({ permission: { resource: 'STUDENT', action: 'UPDATE' } })
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(upsertStudentProfileDetailsSchema, input)
  if (!parsed.success) return validationError(parsed.issues[0]?.message, 'Données invalides')

  try {
    const granted = await getUserPermissionsInSchool(auth.data.schoolId, auth.data.user.id)
    const perms = resolveStudentProfilePermissions(auth.data.roles, granted)

    const guard = assertCanEditProfileFields(parsed.output, perms)
    if (!guard.ok) {
      throw new AppError({ message: guard.message, code: ERROR_CODES.FORBIDDEN })
    }

    const saved = await upsertStudentInfoDetails(auth.data.schoolId, parsed.output)

    if (parsed.output.medicalInfo !== undefined || parsed.output.confidentialNotes !== undefined) {
      logAuditAsync({
        userId: auth.data.user.id,
        schoolId: auth.data.schoolId,
        action: 'UPDATE',
        resource: 'STUDENT_INFO',
        resourceId: parsed.output.studentId,
        details: {
          updatedMedical: parsed.output.medicalInfo !== undefined,
          updatedConfidentialNotes: parsed.output.confidentialNotes !== undefined,
        },
      })
    }

    return { data: projectStudentProfileForViewer(saved, perms) }
  } catch (error) {
    return buildError(error)
  }
}
