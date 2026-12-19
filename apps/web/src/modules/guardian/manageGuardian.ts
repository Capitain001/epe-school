import 'server-only'
import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { createGuardianRecord, findGuardianInSchool, updateGuardianRecord } from '@/services/guardian/server'
import { createGuardianStudentRecord } from '@/services/guardian-student/server'
import { findStudentRecord } from '@/services/student/server'
import { createPerson, updatePerson } from '@/services/user/server'
import type { CreateGuardianOutput, UpdateGuardianDataOutput } from '@/services/guardian/validation'

/**
 * Crée une personne + profil tuteur + lien vers un élève de l'école en une transaction.
 * Garantit qu'aucun tuteur orphelin n'est créé hors de la visibilité de `schoolId`.
 */
export async function registerGuardian(schoolId: string, input: CreateGuardianOutput) {
  // Contrôle AVANT transaction (PGlite = une seule connexion).
  const student = await findStudentRecord(prisma, input.studentId, schoolId)
  if (!student) {
    throw new AppError({ message: 'Élève introuvable dans cette école', code: ERROR_CODES.NOT_FOUND })
  }

  const created = await prisma.$transaction(async (tx) => {
    const person = await createPerson(tx, { firstName: input.firstName, lastName: input.lastName })
    const guardian = await createGuardianRecord(tx, {
      userId: person.id,
      occupation: input.occupation ?? null,
    })
    const link = await createGuardianStudentRecord(tx, {
      guardianId: guardian.id,
      studentId: input.studentId,
      relationship: input.relationship,
      isPrimary: input.isPrimary,
      isFinancialResponsible: input.isFinancialResponsible,
      canPickUp: input.canPickUp,
      hasLegalCustody: input.hasLegalCustody,
    })
    return { ...guardian, link }
  })

  await invalidateEvent('GUARDIAN_CREATED', schoolId)
  return created
}

export async function editGuardian(guardianId: string, schoolId: string, data: UpdateGuardianDataOutput) {
  const existing = await findGuardianInSchool(guardianId, schoolId)
  if (!existing) {
    throw new AppError({ message: 'Tuteur introuvable dans cette école', code: ERROR_CODES.NOT_FOUND })
  }

  const { occupation, ...identity } = data
  const updated = await prisma.$transaction(async (tx) => {
    if (identity.firstName !== undefined || identity.lastName !== undefined) {
      await updatePerson(tx, existing.userId, identity)
    }
    if (occupation !== undefined) {
      return updateGuardianRecord(tx, guardianId, { occupation })
    }
    return { id: guardianId, userId: existing.userId }
  })

  await invalidateEvent('GUARDIAN_UPDATED', schoolId, guardianId)
  return updated
}
