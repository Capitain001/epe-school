import 'server-only'
import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { createGuardianRecord } from '@/services/guardian/server'
import {
  createImportBatchInTx,
  findImportBatchForAction,
  markImportBatchAppliedInTx,
  markImportBatchCanceledInTx,
} from '@/services/import-batch/server'
import {
  createImportRowsInTx,
  getValidImportRowsInTx,
  markImportRowAppliedInTx,
} from '@/services/import-row/server'
import { matriculePrefix, nextMatricule } from '@/services/student/policy'
import { createStudentRecord, getLastMatricule } from '@/services/student/server'
import { activateTeacher } from '@/services/teacher/server'
import { activateUserSchool } from '@/services/user-school/server'
import { createPerson } from '@/services/user/server'
import type { PreviewImportBatchOutput } from '@/services/import-batch/validation'
import {
  validateImportRows,
  type NormalizedGuardianRow,
  type NormalizedStudentRow,
  type NormalizedTeacherRow,
} from './policy'

/** Dry-run : valide les lignes et crée un lot en statut `PREVIEW` sans toucher aux tables métier. */
export async function previewImportBatch(
  schoolId: string,
  createdById: string,
  input: PreviewImportBatchOutput,
) {
  const evaluated = validateImportRows(input.kind, input.rows)

  const batch = await prisma.$transaction(async (tx) => {
    const created = await createImportBatchInTx(tx, {
      schoolId,
      kind: input.kind,
      fileName: input.fileName,
      totalRows: evaluated.totalRows,
      validRows: evaluated.validRows,
      errorRows: evaluated.errorRows,
      createdById,
    })

    await createImportRowsInTx(
      tx,
      evaluated.rows.map((row) => ({
        schoolId,
        batchId: created.id,
        rowNumber: row.rowNumber,
        data: row.data as Prisma.InputJsonValue,
        status: row.status,
        ...(row.errors.length > 0 ? { errors: row.errors as Prisma.InputJsonValue } : {}),
      })),
    )

    return created
  })

  await invalidateEvent('IMPORT_BATCH_CREATED', schoolId)
  return {
    ...batch,
    errors: evaluated.rows
      .filter((r) => r.status === 'ERROR')
      .map((r) => ({ rowNumber: r.rowNumber, errors: r.errors })),
  }
}

/** Applique toutes les lignes `VALID` d'un lot `PREVIEW` en UNE transaction. */
export async function applyImportBatch(schoolId: string, batchId: string) {
  const batch = await findImportBatchForAction(prisma, batchId, schoolId)
  if (!batch) {
    throw new AppError({ message: 'Lot d’import introuvable dans cette école', code: ERROR_CODES.NOT_FOUND })
  }
  if (batch.status !== 'PREVIEW') {
    throw new AppError({ message: 'Ce lot d’import a déjà été traité ou annulé', code: ERROR_CODES.CONFLICT })
  }
  if (batch.validRows === 0) {
    throw new AppError({ message: 'Aucune ligne valide à importer dans ce lot', code: ERROR_CODES.BAD_REQUEST })
  }
  if (batch.kind === 'GRADES') {
    throw new AppError({ message: 'L’import de notes sera disponible au lot 5', code: ERROR_CODES.BAD_REQUEST })
  }

  const year = new Date().getFullYear()
  // Lu AVANT la transaction : PGlite n'a qu'une connexion.
  let lastMatricule =
    batch.kind === 'STUDENTS' ? await getLastMatricule(schoolId, matriculePrefix(year)) : null

  const appliedCount = await prisma.$transaction(async (tx) => {
    const fresh = await findImportBatchForAction(tx, batchId, schoolId)
    if (!fresh || fresh.status !== 'PREVIEW') {
      throw new AppError({ message: 'Ce lot d’import a déjà été traité ou annulé', code: ERROR_CODES.CONFLICT })
    }

    const validRows = await getValidImportRowsInTx(tx, schoolId, batchId)
    for (const row of validRows) {
      if (fresh.kind === 'STUDENTS') {
        const data = row.data as unknown as NormalizedStudentRow
        const matricule = nextMatricule(year, lastMatricule)
        lastMatricule = matricule
        const person = await createPerson(tx, {
          firstName: data.firstName,
          lastName: data.lastName,
          sex: data.sex,
          dateOfBirth: data.dateOfBirth ? new Date(`${data.dateOfBirth}T00:00:00.000Z`) : null,
          birthPlace: data.birthPlace,
        })
        const student = await createStudentRecord(tx, { userId: person.id, schoolId, matricule })
        await markImportRowAppliedInTx(tx, row.id, schoolId, student.id)
      } else if (fresh.kind === 'TEACHERS') {
        const data = row.data as unknown as NormalizedTeacherRow
        const person = await createPerson(tx, {
          firstName: data.firstName,
          lastName: data.lastName,
        })
        await activateUserSchool(tx, { userId: person.id, schoolId, role: 'TEACHER' })
        const teacher = await activateTeacher(tx, person.id, schoolId, {
          hireDate: data.hireDate ? new Date(`${data.hireDate}T00:00:00.000Z`) : null,
          employmentType: data.employmentType,
        })
        await markImportRowAppliedInTx(tx, row.id, schoolId, teacher.id)
      } else if (fresh.kind === 'GUARDIANS') {
        const data = row.data as unknown as NormalizedGuardianRow
        const person = await createPerson(tx, {
          firstName: data.firstName,
          lastName: data.lastName,
        })
        const guardian = await createGuardianRecord(tx, { userId: person.id, occupation: data.occupation })
        await markImportRowAppliedInTx(tx, row.id, schoolId, guardian.id)
      }
    }

    await markImportBatchAppliedInTx(tx, batchId, schoolId)
    return validRows.length
  })

  await invalidateEvent('IMPORT_BATCH_APPLIED', schoolId, batchId)
  return { batchId, appliedCount }
}

/** Annule un lot encore en statut `PREVIEW`. */
export async function cancelImportBatch(schoolId: string, batchId: string) {
  const batch = await findImportBatchForAction(prisma, batchId, schoolId)
  if (!batch) {
    throw new AppError({ message: 'Lot d’import introuvable dans cette école', code: ERROR_CODES.NOT_FOUND })
  }
  if (batch.status !== 'PREVIEW') {
    throw new AppError({ message: 'Seul un lot en prévisualisation peut être annulé', code: ERROR_CODES.CONFLICT })
  }

  const canceled = await prisma.$transaction((tx) => markImportBatchCanceledInTx(tx, batchId, schoolId))
  await invalidateEvent('IMPORT_BATCH_CANCELED', schoolId, batchId)
  return canceled
}
