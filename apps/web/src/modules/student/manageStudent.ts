import 'server-only'
import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { matriculePrefix, nextMatricule } from '@/services/student/policy'
import { createStudentRecord, findStudentRecord, getLastMatricule, updateStudentRecord } from '@/services/student/server'
import { createPerson, updatePerson } from '@/services/user/server'
import type { CreateStudentOutput, UpdateStudentDataOutput } from '@/services/student/validation'

const MATRICULE_ATTEMPTS = 5

/**
 * Admission : la personne puis son dossier, dans une même transaction (aucune personne orpheline).
 * Le matricule est généré ici, jamais saisi. Deux admissions simultanées peuvent viser la même séquence :
 * l'unicité (schoolId, matricule) tranche, toute la transaction est rejouée avec le matricule suivant.
 */
export async function registerStudent(schoolId: string, identity: CreateStudentOutput) {
  const year = new Date().getFullYear()

  for (let attempt = 1; ; attempt++) {
    // Lu AVANT la transaction : PGlite n'a qu'une connexion.
    const matricule = nextMatricule(year, await getLastMatricule(schoolId, matriculePrefix(year)))
    try {
      const student = await prisma.$transaction(async (tx) => {
        const person = await createPerson(tx, identity)
        const { id } = await createStudentRecord(tx, { userId: person.id, schoolId, matricule })
        return findStudentRecord(tx, id, schoolId)
      })
      await invalidateEvent('STUDENT_CREATED', schoolId)
      return student!
    } catch (error) {
      const isConflict = error instanceof AppError && error.code === ERROR_CODES.CONFLICT
      if (!isConflict || attempt >= MATRICULE_ATTEMPTS) throw error
    }
  }
}

/** Le statut appartient au dossier, l'identité à la personne : les deux changent ensemble ou pas du tout. */
export async function editStudent(studentId: string, schoolId: string, { status, ...identity }: UpdateStudentDataOutput) {
  const student = await prisma.$transaction(async (tx) => {
    const { userId } = await updateStudentRecord(tx, studentId, schoolId, { status })
    if (Object.values(identity).some((value) => value !== undefined)) await updatePerson(tx, userId, identity)
    return findStudentRecord(tx, studentId, schoolId)
  })

  await invalidateEvent('STUDENT_UPDATED', schoolId, studentId)
  return student!
}
