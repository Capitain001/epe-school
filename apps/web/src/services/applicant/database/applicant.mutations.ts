import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import { canChangeApplicantStatus, canEditApplicant } from '../policy'
import type { CreateApplicantOutput, UpdateApplicantDataOutput, UpdateApplicantStatusDataOutput } from '../validation'
import { findApplicantForDecision } from './applicant.queries'

const applicantMutationSelect = {
  id: true,
  status: true,
  decidedAt: true,
  decisionNote: true,
  studentId: true,
} as const

export async function createApplicant(data: CreateApplicantOutput & { schoolId: string }) {
  const applicant = await tryConstraint(
    prisma.applicant.create({ data, select: applicantMutationSelect }),
  )

  await invalidateEvent('APPLICANT_CREATED', data.schoolId)
  return applicant
}

export async function updateApplicant(applicantId: string, schoolId: string, data: UpdateApplicantDataOutput) {
  const current = await findApplicantForDecision(prisma, applicantId, schoolId)
  if (!current) {
    throw new AppError({ message: 'Candidat introuvable dans cette école', code: ERROR_CODES.NOT_FOUND, reason: 'APPLICANT_NOT_FOUND' })
  }

  const verdict = canEditApplicant(current.status)
  if (!verdict.ok) {
    throw new AppError({ message: verdict.reason, code: ERROR_CODES.CONFLICT })
  }

  const applicant = await tryConstraint(
    prisma.applicant.update({ where: { id: applicantId, schoolId }, data, select: applicantMutationSelect }),
  )

  await invalidateEvent('APPLICANT_UPDATED', schoolId, applicantId)
  return applicant
}

export async function updateApplicantStatus(
  applicantId: string,
  schoolId: string,
  data: UpdateApplicantStatusDataOutput,
) {
  const current = await findApplicantForDecision(prisma, applicantId, schoolId)
  if (!current) {
    throw new AppError({ message: 'Candidat introuvable dans cette école', code: ERROR_CODES.NOT_FOUND, reason: 'APPLICANT_NOT_FOUND' })
  }

  const verdict = canChangeApplicantStatus(current.status, data.status)
  if (!verdict.ok) {
    throw new AppError({ message: verdict.reason, code: ERROR_CODES.CONFLICT })
  }

  const applicant = await tryConstraint(
    prisma.applicant.update({
      where: { id: applicantId, schoolId },
      data: {
        status: data.status,
        decidedAt: data.status === 'WAITLISTED' ? null : new Date(),
        ...(data.decisionNote !== undefined ? { decisionNote: data.decisionNote } : {}),
      },
      select: applicantMutationSelect,
    }),
  )

  await invalidateEvent('APPLICANT_UPDATED', schoolId, applicantId)
  return applicant
}

/** Marque un candidat comme admis dans une transaction externe (`modules/admission`). */
export async function markApplicantAdmittedInTx(
  tx: Prisma.TransactionClient,
  applicantId: string,
  schoolId: string,
  studentId: string,
  decisionNote?: string | null,
) {
  return tryConstraint(
    tx.applicant.update({
      where: { id: applicantId, schoolId },
      data: {
        status: 'ADMITTED',
        studentId,
        decidedAt: new Date(),
        ...(decisionNote !== undefined ? { decisionNote } : {}),
      },
      select: applicantMutationSelect,
    }),
  )
}
