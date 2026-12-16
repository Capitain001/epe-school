import * as v from 'valibot'
import { prisma } from '@/lib/prisma'
import { authAccess } from '@/services/auth'
import {
  PERSONNEL_ASSIGNABLE_FUNCTION_NAMES,
  parsePersonnelAssignableFunctionNames,
} from '@/services/user-function/policy'

const assignmentSchema = v.object({
  userId: v.pipe(v.string(), v.uuid()),
  functionNames: v.array(v.string()),
})

export async function PUT(request: Request) {
  const access = await authAccess({ roles: ['ADMIN', 'DIRECTOR'] })
  if (!access.data) {
    return Response.json({ error: access.error }, { status: access.status })
  }

  const payload: unknown = await request.json().catch(() => null)
  const parsed = v.safeParse(assignmentSchema, payload)
  if (!parsed.success) return Response.json({ error: 'Données invalides' }, { status: 400 })

  const functionNames = parsePersonnelAssignableFunctionNames(parsed.output.functionNames)
  if (!functionNames) {
    return Response.json({ error: 'Fonctions attribuables invalides' }, { status: 400 })
  }

  const { schoolId, user } = access.data
  const targetUserId = parsed.output.userId
  const selectedNames = new Set<string>(functionNames)
  const result = await prisma.$transaction(async (tx) => {
    const membership = await tx.userSchool.findFirst({
      where: {
        schoolId,
        userId: targetUserId,
        role: 'PERSONNEL',
        status: 'ACTIVE',
        user: { deletedAt: null, authUser: { is: { status: 'ACTIVE' } } },
        school: { deletedAt: null },
      },
      select: { id: true },
    })
    if (!membership) return { error: 'Membre PERSONNEL actif introuvable', status: 404 as const }

    const functions = await tx.function.findMany({
      where: {
        schoolId,
        isSystem: true,
        name: { in: [...PERSONNEL_ASSIGNABLE_FUNCTION_NAMES] },
      },
      select: { id: true, name: true },
    })
    if (functions.length !== PERSONNEL_ASSIGNABLE_FUNCTION_NAMES.length) {
      return {
        error: 'Les fonctions du personnel ne sont pas initialisées. Exécutez le rattrapage.',
        status: 409 as const,
      }
    }

    const selectedIds = functions.filter(({ name }) => selectedNames.has(name)).map(({ id }) => id)
    const existingAssignments = await tx.userFunction.findMany({
      where: { schoolId, userId: targetUserId, functionId: { in: functions.map(({ id }) => id) } },
      select: { functionId: true },
    })
    const existingIds = new Set(existingAssignments.map(({ functionId }) => functionId))
    const removedIds = existingAssignments
      .map(({ functionId }) => functionId)
      .filter((functionId) => !selectedIds.includes(functionId))
    const addedIds = selectedIds.filter((functionId) => !existingIds.has(functionId))

    if (removedIds.length > 0) {
      await tx.userFunction.deleteMany({
        where: { schoolId, userId: targetUserId, functionId: { in: removedIds } },
      })
    }
    if (addedIds.length > 0) {
      await tx.userFunction.createMany({
        data: addedIds.map((functionId) => ({
          schoolId,
          userId: targetUserId,
          functionId,
          assignedById: user.id,
        })),
      })
    }
    return { data: { functionNames } }
  })

  if ('error' in result) {
    return Response.json({ error: result.error }, { status: result.status })
  }
  return Response.json(result)
}
