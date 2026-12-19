import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import type { CreateClassCouncilOutput, UpdateClassCouncilDataOutput } from '../validation'

const councilMutationSelect = {
  id: true,
  classroomId: true,
  termId: true,
  heldAt: true,
  isClosed: true,
  minutes: true,
} as const

export async function createClassCouncil(data: CreateClassCouncilOutput & { schoolId: string }) {
  const council = await tryConstraint(
    prisma.classCouncil.create({ data, select: councilMutationSelect }),
  )

  await invalidateEvent('CLASS_COUNCIL_CREATED', data.schoolId)
  return council
}

export async function updateClassCouncil(
  councilId: string,
  schoolId: string,
  data: UpdateClassCouncilDataOutput,
) {
  const current = await prisma.classCouncil.findFirst({
    where: { id: councilId, schoolId },
    select: { id: true, isClosed: true },
  })
  if (!current) throw new AppError({ message: 'Conseil de classe introuvable', code: ERROR_CODES.NOT_FOUND })
  if (current.isClosed) {
    throw new AppError({ message: 'Le conseil est clôturé : rouvrez-le avant de le modifier', code: ERROR_CODES.CONFLICT })
  }

  const council = await tryConstraint(
    prisma.classCouncil.update({
      where: { id: councilId, schoolId },
      data,
      select: councilMutationSelect,
    }),
  )

  await invalidateEvent('CLASS_COUNCIL_UPDATED', schoolId, councilId)
  return council
}

export async function setClassCouncilClosed(councilId: string, schoolId: string, isClosed: boolean) {
  const council = await tryConstraint(
    prisma.classCouncil.update({
      where: { id: councilId, schoolId },
      data: { isClosed },
      select: councilMutationSelect,
    }),
  )

  await invalidateEvent('CLASS_COUNCIL_UPDATED', schoolId, councilId)
  return council
}
