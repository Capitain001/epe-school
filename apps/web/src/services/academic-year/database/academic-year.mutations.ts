import { prisma } from '@/lib/prisma'
import { invalidateEvent } from '@/cache/server/graph'
import { ERROR_CODES, ERRORS } from '@/config'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import type { AcademicYearRecordData } from '../types'

const academicYearSelect = {
  id: true,
  name: true,
  startDate: true,
  endDate: true,
  isCurrent: true,
} as const

export async function createAcademicYear(
  data: AcademicYearRecordData & { schoolId: string },
) {
  // La première année d'une école devient l'année en cours : sans elle, rien d'autre ne peut se créer.
  // Lecture hors transaction (PGlite : une seule connexion) ; un doublon de « courante » reste rattrapable via setCurrent.
  const isFirstYear = (await prisma.academicYear.count({ where: { schoolId: data.schoolId } })) === 0
  const academicYear = await tryConstraint(
    prisma.academicYear.create({
      data: { ...data, isCurrent: isFirstYear },
      select: academicYearSelect,
    }),
  )

  await invalidateEvent('ACADEMIC_YEAR_CREATED', data.schoolId)
  return academicYear
}

export async function updateAcademicYear(
  academicYearId: string,
  schoolId: string,
  data: AcademicYearRecordData,
) {
  const academicYear = await tryConstraint(
    prisma.academicYear.update({
      where: { id: academicYearId, schoolId },
      data,
      select: academicYearSelect,
    }),
  )

  await invalidateEvent('ACADEMIC_YEAR_UPDATED', schoolId)
  return academicYear
}

export async function setCurrentAcademicYear(academicYearId: string, schoolId: string) {
  const academicYear = await tryConstraint(
    prisma.$transaction(
      async (tx) => {
        const target = await tx.academicYear.findFirst({
          where: { id: academicYearId, schoolId },
          select: { id: true },
        })
        if (!target) {
          throw new AppError({
            message: ERRORS.ACADEMIC.YEAR_NOT_FOUND,
            code: ERROR_CODES.NOT_FOUND,
          })
        }

        await tx.academicYear.updateMany({
          where: { schoolId, isCurrent: true },
          data: { isCurrent: false },
        })
        return tx.academicYear.update({
          where: { id: target.id, schoolId },
          data: { isCurrent: true },
          select: academicYearSelect,
        })
      },
      { isolationLevel: 'Serializable' },
    ),
  )

  await invalidateEvent('ACADEMIC_YEAR_CURRENT_SET', schoolId)
  return academicYear
}
