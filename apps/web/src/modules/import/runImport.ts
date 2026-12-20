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
  validateGradeImportRows,
  validateImportRows,
  type NormalizedGradeRow,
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
  let evaluated
  if (input.kind === 'GRADES') {
    const evalIds = new Set<string>()
    if (input.evaluationId) evalIds.add(input.evaluationId)
    for (const r of input.rows) {
      if (typeof r.evaluationId === 'string' && r.evaluationId.trim()) {
        evalIds.add(r.evaluationId.trim())
      }
    }

    const evaluations =
      evalIds.size > 0
        ? await prisma.evaluation.findMany({
            where: { schoolId, id: { in: [...evalIds] }, deletedAt: null },
            select: { id: true, classroomId: true, maxScore: true, isLocked: true },
          })
        : []
    const evaluationsById = new Map(evaluations.map((e) => [e.id, e]))
    const classroomIds = [...new Set(evaluations.map((e) => e.classroomId))]

    const enrollments =
      classroomIds.length > 0
        ? await prisma.enrollment.findMany({
            where: {
              schoolId,
              classroomId: { in: classroomIds },
              status: 'ACTIVE',
              deletedAt: null,
              student: { deletedAt: null },
            },
            select: { id: true, classroomId: true, student: { select: { matricule: true } } },
          })
        : []
    const activeEnrollmentsByKey = new Map<string, string>()
    for (const enr of enrollments) {
      activeEnrollmentsByKey.set(`${enr.student.matricule.toUpperCase()}::${enr.classroomId}`, enr.id)
    }

    evaluated = validateGradeImportRows(input.rows, {
      defaultEvaluationId: input.evaluationId,
      evaluationsById,
      activeEnrollmentsByKey,
    })
  } else {
    evaluated = validateImportRows(input.kind, input.rows)
  }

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
export async function applyImportBatch(
  schoolId: string,
  batchId: string,
  options: { skipErrorRows?: boolean } = {},
) {
  const batch = await findImportBatchForAction(prisma, batchId, schoolId)
  if (!batch) {
    throw new AppError({ message: 'Lot d’import introuvable dans cette école', code: ERROR_CODES.NOT_FOUND, reason: 'IMPORT_BATCH_NOT_FOUND' })
  }
  if (batch.status !== 'PREVIEW') {
    throw new AppError({ message: 'Ce lot d’import a déjà été traité ou annulé', code: ERROR_CODES.CONFLICT, reason: 'IMPORT_BATCH_ALREADY_PROCESSED' })
  }
  if (batch.validRows === 0) {
    throw new AppError({ message: 'Aucune ligne valide à importer dans ce lot', code: ERROR_CODES.BAD_REQUEST, reason: 'IMPORT_NO_VALID_ROWS' })
  }
  if (batch.kind === 'GRADES' && batch.errorRows > 0 && !options.skipErrorRows) {
    throw new AppError({
      message: `${batch.errorRows} ligne(s) en erreur bloquent l’import. Corrigez le fichier ou activez « Ignorer les lignes en erreur ».`,
      code: ERROR_CODES.BAD_REQUEST,
      reason: 'IMPORT_ERROR_ROWS_BLOCK',
      params: { count: batch.errorRows },
    })
  }

  const year = new Date().getFullYear()
  // Lu AVANT la transaction : PGlite n'a qu'une connexion.
  let lastMatricule =
    batch.kind === 'STUDENTS' ? await getLastMatricule(schoolId, matriculePrefix(year)) : null

  const appliedCount = await prisma.$transaction(async (tx) => {
    const fresh = await findImportBatchForAction(tx, batchId, schoolId)
    if (!fresh || fresh.status !== 'PREVIEW') {
      throw new AppError({ message: 'Ce lot d’import a déjà été traité ou annulé', code: ERROR_CODES.CONFLICT, reason: 'IMPORT_BATCH_ALREADY_PROCESSED' })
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
      } else if (fresh.kind === 'GRADES') {
        const data = row.data as unknown as NormalizedGradeRow
        const evalRow = await tx.evaluation.findFirst({
          where: { id: data.evaluationId, schoolId, deletedAt: null },
          select: { id: true, isLocked: true },
        })
        if (!evalRow) {
          throw new AppError({ message: 'Évaluation introuvable lors de l’application du lot', code: ERROR_CODES.NOT_FOUND })
        }
        if (evalRow.isLocked) {
          throw new AppError({ message: 'Évaluation verrouillée entre-temps : import annulé', code: ERROR_CODES.CONFLICT })
        }
        const saved = await tx.grade.upsert({
          where: {
            evaluationId_enrollmentId: {
              evaluationId: data.evaluationId,
              enrollmentId: data.enrollmentId,
            },
          },
          create: {
            schoolId,
            evaluationId: data.evaluationId,
            enrollmentId: data.enrollmentId,
            status: data.status,
            score: data.status === 'GRADED' ? data.score : null,
            remark: data.remark,
          },
          update: {
            status: data.status,
            score: data.status === 'GRADED' ? data.score : null,
            remark: data.remark,
          },
          select: { id: true },
        })
        await markImportRowAppliedInTx(tx, row.id, schoolId, saved.id)
      }
    }

    await markImportBatchAppliedInTx(tx, batchId, schoolId)
    return validRows.length
  })

  await invalidateEvent('IMPORT_BATCH_APPLIED', schoolId, batchId)
  if (batch.kind === 'GRADES') {
    await invalidateEvent('GRADE_SAVED', schoolId)
  }
  return { batchId, appliedCount }
}

/** Annule un lot encore en statut `PREVIEW`. */
export async function cancelImportBatch(schoolId: string, batchId: string) {
  const batch = await findImportBatchForAction(prisma, batchId, schoolId)
  if (!batch) {
    throw new AppError({ message: 'Lot d’import introuvable dans cette école', code: ERROR_CODES.NOT_FOUND, reason: 'IMPORT_BATCH_NOT_FOUND' })
  }
  if (batch.status !== 'PREVIEW') {
    throw new AppError({ message: 'Seul un lot en prévisualisation peut être annulé', code: ERROR_CODES.CONFLICT, reason: 'IMPORT_BATCH_NOT_PREVIEW' })
  }

  const canceled = await prisma.$transaction((tx) => markImportBatchCanceledInTx(tx, batchId, schoolId))
  await invalidateEvent('IMPORT_BATCH_CANCELED', schoolId, batchId)
  return canceled
}
