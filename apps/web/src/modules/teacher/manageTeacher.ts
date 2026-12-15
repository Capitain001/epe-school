import 'server-only'
import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { createAccount } from '@/modules/registration/createAccount'
import { activateTeacher, removeTeacherRecord } from '@/services/teacher/server'
import { generateTemporaryPassword } from '@/services/teacher/policy'
import { countTeacherTimetableSlots } from '@/services/timetable-slot/server'
import { activateUserSchool, deactivateUserSchool } from '@/services/user-school/server'
import { deleteJustCreatedUser } from '@/services/user/server'
import type { CreateTeacherOutput } from '@/services/teacher/validation'

/**
 * Compte + appartenance à l'école + fiche enseignant. Le mot de passe est généré ici et rendu une seule
 * fois à l'appelant : il n'est ni stocké en clair ni journalisé. Un courriel déjà connu n'est pas rattaché
 * en silence (ce serait ouvrir l'école à un compte tiers) : il passe par une invitation.
 */
export async function registerTeacher(schoolId: string, input: CreateTeacherOutput) {
  const temporaryPassword = generateTemporaryPassword()
  const created = await createAccount({ ...input, password: temporaryPassword })
  if (!created) {
    throw new AppError({
      message: 'Un compte existe déjà avec ce courriel : invitez cette personne depuis les membres',
      code: ERROR_CODES.CONFLICT,
    })
  }

  let teacherId: string
  try {
    teacherId = await prisma.$transaction(async (tx) => {
      await activateUserSchool(tx, { userId: created.userId, schoolId, role: 'TEACHER' })
      return (await activateTeacher(tx, created.userId, schoolId)).id
    })
  } catch (error) {
    await deleteJustCreatedUser(created.userId)
    throw error
  }

  await invalidateEvent('TEACHER_CREATED', schoolId)
  return { id: teacherId, ...input, temporaryPassword }
}

/** Retire l'enseignant de l'école (compte conservé). Refusé tant qu'il a des créneaux. */
export async function dismissTeacher(teacherId: string, schoolId: string) {
  if ((await countTeacherTimetableSlots(schoolId, teacherId)) > 0) {
    throw new AppError({
      message: 'Cet enseignant a encore des créneaux : retirez-les de l’emploi du temps d’abord',
      code: ERROR_CODES.CONFLICT,
    })
  }

  const removed = await prisma.$transaction(async (tx) => {
    const teacher = await removeTeacherRecord(tx, teacherId, schoolId)
    await deactivateUserSchool(tx, { userId: teacher.userId, schoolId, role: 'TEACHER' })
    return teacher
  })

  await invalidateEvent('TEACHER_REMOVED', schoolId, teacherId)
  return { id: removed.id }
}
