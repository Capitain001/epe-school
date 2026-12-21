import 'server-only'
import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { findSchoolGuardianContacts, upsertContactInTx } from '@/services/contact/server'
import { createGuardianRecord } from '@/services/guardian/server'
import { createGuardianStudentRecord } from '@/services/guardian-student/server'
import {
  cancelPreviewBatchIfPendingInTx,
  createImportBatchInTx,
  findImportBatchForAction,
  markImportBatchAppliedInTx,
  markImportBatchCanceledInTx,
} from '@/services/import-batch/server'
import {
  createImportRowsInTx,
  getValidImportRowsInTx,
  markImportRowAppliedInTx,
  markImportRowSkippedInTx,
} from '@/services/import-row/server'
import { upsertStudentNationalIdInTx } from '@/services/student-info/server'
import { matriculePrefix, nextMatricule } from '@/services/student/policy'
import { createStudentRecord, getLastMatricule, updateStudentRecord } from '@/services/student/server'
import { activateTeacher } from '@/services/teacher/server'
import { activateUserSchool } from '@/services/user-school/server'
import { createPerson } from '@/services/user/server'
import type { ImportRowDecision } from '@/services/import-batch/types'
import type { PreviewImportBatchOutput } from '@/services/import-batch/validation'
import {
  matchGuardianCandidate,
  type ExistingGuardianSnapshot,
  type GuardianMatchResult,
} from './guardianMatching'
import {
  MAX_STUDENT_IMPORT_ROWS,
  normalizeClassroomKey,
  validateGradeImportRows,
  validateImportRows,
  type ImportFieldError,
  type NormalizedGradeRow,
  type NormalizedGuardianRow,
  type NormalizedStudentRow,
  type NormalizedTeacherRow,
} from './policy'
import {
  findDuplicateStudentRows,
  type DuplicateCheckRow,
  type ExistingStudentSnapshot,
} from './studentDuplicates'

export type PreviewStudentRowAction = 'CREATE' | 'FORMER_STUDENT' | 'HOMONYM' | 'ERROR'

export type PreviewStudentRowResult = {
  rowNumber: number
  action: PreviewStudentRowAction
  data: NormalizedStudentRow | Record<string, unknown>
  errors: ImportFieldError[]
  notice: string | null
  existingStudent: { id: string; matricule: string; exitDate: string | null } | null
  guardianMatch: GuardianMatchResult | null
}

function toIsoDate(value: Date | null | undefined): string | null {
  return value ? value.toISOString().slice(0, 10) : null
}

async function loadExistingStudentsSnapshot(
  client: Prisma.TransactionClient | typeof prisma,
  schoolId: string,
): Promise<ExistingStudentSnapshot[]> {
  const rows = await client.student.findMany({
    where: { schoolId, deletedAt: null },
    select: {
      id: true,
      matricule: true,
      status: true,
      user: { select: { firstName: true, lastName: true, dateOfBirth: true } },
      info: { select: { nationalId: true } },
      exits: { select: { exitDate: true }, orderBy: { exitDate: 'desc' }, take: 1 },
    },
  })

  return rows.map((row) => ({
    id: row.id,
    matricule: row.matricule,
    firstName: row.user.firstName ?? '',
    lastName: row.user.lastName ?? '',
    dateOfBirth: toIsoDate(row.user.dateOfBirth),
    status: row.status,
    exitDate: toIsoDate(row.exits[0]?.exitDate),
    nationalId: row.info?.nationalId ?? null,
  }))
}

async function loadCurrentYearClassroomNames(schoolId: string): Promise<Set<string>> {
  const currentYear = await prisma.academicYear.findFirst({
    where: { schoolId, isCurrent: true },
    select: { id: true },
  })
  if (!currentYear) return new Set()
  const classrooms = await prisma.classroom.findMany({
    where: { schoolId, academicYearId: currentYear.id, deletedAt: null },
    select: { name: true },
  })
  return new Set(classrooms.map((c) => normalizeClassroomKey(c.name)))
}

function allocateMatricule(year: number, lastMatricule: string | null, usedMatricules: Set<string>): string {
  let candidate = nextMatricule(year, lastMatricule)
  while (usedMatricules.has(candidate.toUpperCase())) {
    candidate = nextMatricule(year, candidate)
  }
  usedMatricules.add(candidate.toUpperCase())
  return candidate
}

/** Dry-run : valide les lignes et crée un lot en statut `PREVIEW` sans toucher aux tables métier. */
export async function previewImportBatch(
  schoolId: string,
  createdById: string,
  input: PreviewImportBatchOutput,
) {
  if (input.kind === 'STUDENTS' && input.rows.length > MAX_STUDENT_IMPORT_ROWS) {
    throw new AppError({
      message: `Ce fichier contient ${input.rows.length} lignes (maximum ${MAX_STUDENT_IMPORT_ROWS} élèves par import).`,
      code: ERROR_CODES.BAD_REQUEST,
      reason: 'IMPORT_TOO_MANY_ROWS',
      params: { count: input.rows.length, max: MAX_STUDENT_IMPORT_ROWS },
    })
  }

  let previewRows: PreviewStudentRowResult[] = []
  let evaluated: {
    rows: { rowNumber: number; status: 'VALID' | 'ERROR'; data: Record<string, unknown>; errors: ImportFieldError[] }[]
    totalRows: number
    validRows: number
    errorRows: number
  }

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
  } else if (input.kind === 'STUDENTS') {
    const [knownClassroomNames, existingStudents, existingGuardians] = await Promise.all([
      loadCurrentYearClassroomNames(schoolId),
      loadExistingStudentsSnapshot(prisma, schoolId),
      findSchoolGuardianContacts(prisma, schoolId),
    ])

    const base = validateImportRows('STUDENTS', input.rows, { knownClassroomNames })
    const validCandidates: DuplicateCheckRow[] = base.rows
      .filter((r) => r.status === 'VALID')
      .map((r) => {
        const d = r.data as unknown as NormalizedStudentRow
        return {
          rowNumber: r.rowNumber,
          firstName: d.firstName,
          lastName: d.lastName,
          dateOfBirth: d.dateOfBirth,
          matricule: d.matricule,
          nationalId: d.nationalId,
        }
      })

    const dupFindings = findDuplicateStudentRows(validCandidates, existingStudents)
    const guardianPool: ExistingGuardianSnapshot[] = [...existingGuardians]

    const finalRows: typeof base.rows = []
    previewRows = []

    for (const row of base.rows) {
      if (row.status === 'ERROR') {
        finalRows.push(row)
        previewRows.push({
          rowNumber: row.rowNumber,
          action: 'ERROR',
          data: row.data,
          errors: row.errors,
          notice: null,
          existingStudent: null,
          guardianMatch: null,
        })
        continue
      }

      const data = row.data as unknown as NormalizedStudentRow
      const finding = dupFindings.get(row.rowNumber) ?? { kind: 'OK' as const }

      if (finding.kind === 'ERROR') {
        const errors: ImportFieldError[] = [{ field: finding.field, message: finding.message }]
        finalRows.push({
          rowNumber: row.rowNumber,
          status: 'ERROR',
          data: row.data,
          errors,
        })
        previewRows.push({
          rowNumber: row.rowNumber,
          action: 'ERROR',
          data,
          errors,
          notice: null,
          existingStudent: finding.existingStudentId
            ? { id: finding.existingStudentId, matricule: finding.existingMatricule ?? '', exitDate: null }
            : null,
          guardianMatch: null,
        })
        continue
      }

      let guardianMatch: GuardianMatchResult | null = null
      if (data.guardian) {
        guardianMatch = matchGuardianCandidate(data.guardian, guardianPool)
        if (guardianMatch.kind === 'CREATE') {
          // Ajout virtuel dans le pool du lot : les fratries dans le même fichier partagent ce tuteur
          guardianPool.push({
            guardianId: `batch-row-${row.rowNumber}`,
            userId: `batch-user-${row.rowNumber}`,
            firstName: data.guardian.firstName,
            lastName: data.guardian.lastName,
            phone: data.guardian.phone,
          })
        }
      }

      finalRows.push(row)
      if (finding.kind === 'FORMER_STUDENT') {
        previewRows.push({
          rowNumber: row.rowNumber,
          action: 'FORMER_STUDENT',
          data,
          errors: [],
          notice: finding.message,
          existingStudent: {
            id: finding.existingStudentId,
            matricule: finding.existingMatricule,
            exitDate: finding.exitDate,
          },
          guardianMatch,
        })
      } else if (finding.kind === 'HOMONYM') {
        previewRows.push({
          rowNumber: row.rowNumber,
          action: 'HOMONYM',
          data,
          errors: [],
          notice: finding.message,
          existingStudent: {
            id: finding.existingStudentId,
            matricule: finding.existingMatricule,
            exitDate: null,
          },
          guardianMatch,
        })
      } else {
        previewRows.push({
          rowNumber: row.rowNumber,
          action: 'CREATE',
          data,
          errors: [],
          notice: null,
          existingStudent: null,
          guardianMatch,
        })
      }
    }

    const validCount = finalRows.filter((r) => r.status === 'VALID').length
    evaluated = {
      rows: finalRows,
      totalRows: finalRows.length,
      validRows: validCount,
      errorRows: finalRows.length - validCount,
    }
  } else {
    evaluated = validateImportRows(input.kind, input.rows)
  }

  const batch = await prisma.$transaction(async (tx) => {
    if (input.replaceBatchId) {
      await cancelPreviewBatchIfPendingInTx(tx, input.replaceBatchId, schoolId)
    }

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
    rows: previewRows,
    errors: evaluated.rows
      .filter((r) => r.status === 'ERROR')
      .map((r) => ({ rowNumber: r.rowNumber, errors: r.errors })),
  }
}

/** Applique toutes les lignes `VALID` d'un lot `PREVIEW` en UNE transaction. */
export async function applyImportBatch(
  schoolId: string,
  batchId: string,
  options: { skipErrorRows?: boolean; decisions?: Record<string, ImportRowDecision> } = {},
) {
  const batch = await findImportBatchForAction(prisma, batchId, schoolId)
  if (!batch) {
    throw new AppError({
      message: 'Lot d’import introuvable dans cette école',
      code: ERROR_CODES.NOT_FOUND,
      reason: 'IMPORT_BATCH_NOT_FOUND',
    })
  }
  if (batch.status !== 'PREVIEW') {
    throw new AppError({
      message: 'Ce lot d’import a déjà été traité ou annulé',
      code: ERROR_CODES.CONFLICT,
      reason: 'IMPORT_BATCH_ALREADY_PROCESSED',
    })
  }
  if (batch.validRows === 0) {
    throw new AppError({
      message: 'Aucune ligne valide à importer dans ce lot',
      code: ERROR_CODES.BAD_REQUEST,
      reason: 'IMPORT_NO_VALID_ROWS',
    })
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

  const decisions = options.decisions ?? {}

  const summary = await prisma.$transaction(async (tx) => {
    const fresh = await findImportBatchForAction(tx, batchId, schoolId)
    if (!fresh || fresh.status !== 'PREVIEW') {
      throw new AppError({
        message: 'Ce lot d’import a déjà été traité ou annulé',
        code: ERROR_CODES.CONFLICT,
        reason: 'IMPORT_BATCH_ALREADY_PROCESSED',
      })
    }

    const validRows = await getValidImportRowsInTx(tx, schoolId, batchId)
    let createdCount = 0
    let readmittedCount = 0
    let skippedCount = 0
    const preparedByClassroom = new Map<string, string[]>()

    if (fresh.kind === 'STUDENTS') {
      const existingStudents = await loadExistingStudentsSnapshot(tx, schoolId)
      const guardianPool: ExistingGuardianSnapshot[] = await findSchoolGuardianContacts(tx, schoolId)

      const checkRows: DuplicateCheckRow[] = validRows.map((row) => {
        const data = row.data as unknown as NormalizedStudentRow
        return {
          rowNumber: row.rowNumber,
          firstName: data.firstName,
          lastName: data.lastName,
          dateOfBirth: data.dateOfBirth,
          matricule: data.matricule ?? null,
          nationalId: data.nationalId ?? null,
        }
      })

      // Recalcul des doublons DANS la transaction : bloque si l'état a changé depuis l'aperçu
      const freshFindings = findDuplicateStudentRows(checkRows, existingStudents)

      const usedMatricules = new Set<string>(existingStudents.map((s) => s.matricule.toUpperCase()))
      for (const row of validRows) {
        const data = row.data as unknown as NormalizedStudentRow
        if (data.matricule) usedMatricules.add(data.matricule.trim().toUpperCase())
      }

      let unresolvedCount = 0
      for (const row of validRows) {
        const finding = freshFindings.get(row.rowNumber) ?? { kind: 'OK' as const }
        const decision = decisions[String(row.rowNumber)]
        if (finding.kind === 'ERROR') {
          throw new AppError({
            message: 'Les dossiers ont changé depuis la vérification. Relancez la vérification.',
            code: ERROR_CODES.CONFLICT,
            reason: 'IMPORT_STALE_PREVIEW',
          })
        }
        if (finding.kind === 'FORMER_STUDENT' && decision?.student !== 'READMIT' && decision?.student !== 'SKIP') {
          unresolvedCount++
        }
        if (finding.kind === 'HOMONYM' && decision?.student !== 'CREATE' && decision?.student !== 'SKIP') {
          unresolvedCount++
        }
      }

      if (unresolvedCount > 0) {
        throw new AppError({
          message: `${unresolvedCount} ligne(s) demandent encore votre choix avant de confirmer.`,
          code: ERROR_CODES.BAD_REQUEST,
          reason: 'IMPORT_UNRESOLVED_DECISIONS',
          params: { count: unresolvedCount },
        })
      }

      for (const row of validRows) {
        const data = row.data as unknown as NormalizedStudentRow
        const finding = freshFindings.get(row.rowNumber) ?? { kind: 'OK' as const }
        const decision = decisions[String(row.rowNumber)]

        if (decision?.student === 'SKIP') {
          await markImportRowSkippedInTx(tx, row.id, schoolId)
          skippedCount++
          continue
        }

        let targetStudentId: string
        if (finding.kind === 'FORMER_STUDENT' && decision?.student === 'READMIT') {
          await updateStudentRecord(tx, finding.existingStudentId, schoolId, { status: 'ACTIVE' })
          targetStudentId = finding.existingStudentId
          readmittedCount++
        } else {
          const providedMatricule = data.matricule?.trim() || null
          const matricule = providedMatricule ?? allocateMatricule(year, lastMatricule, usedMatricules)
          if (!providedMatricule) lastMatricule = matricule

          const person = await createPerson(tx, {
            firstName: data.firstName,
            lastName: data.lastName,
            sex: data.sex,
            dateOfBirth: data.dateOfBirth ? new Date(`${data.dateOfBirth}T00:00:00.000Z`) : null,
            birthPlace: data.birthPlace,
          })
          const student = await createStudentRecord(tx, { userId: person.id, schoolId, matricule })
          targetStudentId = student.id
          if (data.nationalId) {
            await upsertStudentNationalIdInTx(tx, {
              schoolId,
              studentId: targetStudentId,
              nationalId: data.nationalId,
            })
          }
          createdCount++
        }

        if (data.guardian) {
          const match = matchGuardianCandidate(data.guardian, guardianPool)
          let guardianId: string

          if (match.kind === 'REUSE') {
            guardianId = match.guardianId
          } else if (match.kind === 'CONFIRM') {
            if (decision?.guardian !== 'REUSE' && decision?.guardian !== 'NEW') {
              throw new AppError({
                message: 'Une correspondance de tuteur demande votre confirmation.',
                code: ERROR_CODES.BAD_REQUEST,
                reason: 'IMPORT_UNRESOLVED_DECISIONS',
                params: { count: 1 },
              })
            }
            if (decision.guardian === 'REUSE') {
              guardianId = match.guardianId
            } else {
              const gPerson = await createPerson(tx, {
                firstName: data.guardian.firstName,
                lastName: data.guardian.lastName,
              })
              const gRecord = await createGuardianRecord(tx, { userId: gPerson.id, occupation: null })
              await upsertContactInTx(tx, {
                schoolId,
                userId: gPerson.id,
                phone: data.guardian.phone,
              })
              guardianId = gRecord.id
              guardianPool.push({
                guardianId,
                userId: gPerson.id,
                firstName: data.guardian.firstName,
                lastName: data.guardian.lastName,
                phone: data.guardian.phone,
              })
            }
          } else {
            const gPerson = await createPerson(tx, {
              firstName: data.guardian.firstName,
              lastName: data.guardian.lastName,
            })
            const gRecord = await createGuardianRecord(tx, { userId: gPerson.id, occupation: null })
            await upsertContactInTx(tx, {
              schoolId,
              userId: gPerson.id,
              phone: data.guardian.phone,
            })
            guardianId = gRecord.id
            guardianPool.push({
              guardianId,
              userId: gPerson.id,
              firstName: data.guardian.firstName,
              lastName: data.guardian.lastName,
              phone: data.guardian.phone,
            })
          }

          const existingLink = await tx.guardianStudent.findUnique({
            where: { guardianId_studentId: { guardianId, studentId: targetStudentId } },
            select: { id: true },
          })
          if (!existingLink) {
            await createGuardianStudentRecord(tx, {
              guardianId,
              studentId: targetStudentId,
              relationship: data.guardian.relationship,
              isPrimary: true,
              isFinancialResponsible: false,
              canPickUp: true,
              hasLegalCustody: true,
            })
          }
        }

        if (data.classroomName) {
          const list = preparedByClassroom.get(data.classroomName) ?? []
          list.push(targetStudentId)
          preparedByClassroom.set(data.classroomName, list)
        }

        await markImportRowAppliedInTx(tx, row.id, schoolId, targetStudentId)
      }

      if (createdCount + readmittedCount === 0) {
        throw new AppError({
          message: 'Aucune ligne retenue pour l’import.',
          code: ERROR_CODES.BAD_REQUEST,
          reason: 'IMPORT_NO_VALID_ROWS',
        })
      }
    } else {
      for (const row of validRows) {
        if (fresh.kind === 'TEACHERS') {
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
          createdCount++
        } else if (fresh.kind === 'GUARDIANS') {
          const data = row.data as unknown as NormalizedGuardianRow
          const person = await createPerson(tx, {
            firstName: data.firstName,
            lastName: data.lastName,
          })
          const guardian = await createGuardianRecord(tx, { userId: person.id, occupation: data.occupation })
          await markImportRowAppliedInTx(tx, row.id, schoolId, guardian.id)
          createdCount++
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
          createdCount++
        }
      }
    }

    await markImportBatchAppliedInTx(tx, batchId, schoolId)
    return {
      appliedCount: createdCount + readmittedCount,
      createdCount,
      readmittedCount,
      skippedCount,
      preparedClassrooms: [...preparedByClassroom.entries()].map(([classroomName, studentIds]) => ({
        classroomName,
        studentIds,
      })),
    }
  })

  await invalidateEvent('IMPORT_BATCH_APPLIED', schoolId, batchId)
  if (batch.kind === 'GRADES') {
    await invalidateEvent('GRADE_SAVED', schoolId)
  }
  return { batchId, ...summary }
}

/** Annule un lot encore en statut `PREVIEW`. */
export async function cancelImportBatch(schoolId: string, batchId: string) {
  const batch = await findImportBatchForAction(prisma, batchId, schoolId)
  if (!batch) {
    throw new AppError({
      message: 'Lot d’import introuvable dans cette école',
      code: ERROR_CODES.NOT_FOUND,
      reason: 'IMPORT_BATCH_NOT_FOUND',
    })
  }
  if (batch.status !== 'PREVIEW') {
    throw new AppError({
      message: 'Seul un lot en prévisualisation peut être annulé',
      code: ERROR_CODES.CONFLICT,
      reason: 'IMPORT_BATCH_NOT_PREVIEW',
    })
  }

  const canceled = await prisma.$transaction((tx) => markImportBatchCanceledInTx(tx, batchId, schoolId))
  await invalidateEvent('IMPORT_BATCH_CANCELED', schoolId, batchId)
  return canceled
}
