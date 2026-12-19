import 'server-only'
import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { createAccount, rollbackCreatedAccount } from '@/modules/registration/createAccount'
import { activateTeacher, removeTeacherRecord } from '@/services/teacher/server'
import { generateTemporaryPassword } from '@/services/teacher/policy'
import { validatePasswordShape } from '@/services/user/policy'
import { countTeacherTimetableSlots } from '@/services/timetable-slot/server'
import { activateUserSchool, deactivateUserSchool } from '@/services/user-school/server'
import type { CreateTeacherOutput } from '@/services/teacher/validation'

/**
 * Compte + appartenance à l'école + fiche enseignant. Mot de passe aléatoire (rendu une seule fois à
 * l'appelant) ou fixé par l'école ; dans les deux cas jamais stocké en clair ni journalisé. Un courriel déjà connu n'est pas rattaché
 * en silence (ce serait ouvrir l'école à un compte tiers) : il passe par une invitation.
 */
export async function registerTeacher(schoolId: string, input: CreateTeacherOutput) {
  const { passwordMode, password: fixedPassword, hireDate, employmentType, ...person } = input
  let password: string
  if (passwordMode === 'FIXED') {
    const problem = validatePasswordShape(fixedPassword ?? '')
    if (problem) throw new AppError({ message: problem, code: ERROR_CODES.BAD_REQUEST })
    password = fixedPassword!
  } else {
    password = generateTemporaryPassword()
  }

  // Quelle que soit la méthode, l'enseignant devra choisir son propre mot de passe à la première connexion.
  const created = await createAccount({ ...person, password }, { mustChangePassword: true })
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
      return (await activateTeacher(tx, created.userId, schoolId, { hireDate, employmentType })).id
    })
  } catch (error) {
    await rollbackCreatedAccount(created)
    throw error
  }

  await invalidateEvent('TEACHER_CREATED', schoolId)
  // Un mot de passe fixé par l'école n'est pas renvoyé : l'école le connaît déjà.
  return { id: teacherId, ...person, passwordMode, temporaryPassword: passwordMode === 'GENERATED' ? password : null }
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
