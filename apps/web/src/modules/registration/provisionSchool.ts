import type { Prisma } from '@/generated/prisma/client'

type Tx = Prisma.TransactionClient
type Resource = Prisma.PermissionCreateManyInput['resource']
type Action = Prisma.PermissionCreateManyInput['action']

const READ: Action = 'READ'
const CREATE: Action = 'CREATE'
const UPDATE: Action = 'UPDATE'
const APPROVE: Action = 'APPROVE'
const EXPORT: Action = 'EXPORT'

type SystemFunction = {
  name: string
  description: string
  grants: Partial<Record<Resource, Action[]>>
}

export const SYSTEM_FUNCTIONS: SystemFunction[] = [
  {
    name: 'Scolarité',
    description: 'Élèves, inscriptions, classes et emplois du temps',
    grants: {
      STUDENT: [READ, CREATE, UPDATE],
      GUARDIAN: [READ, CREATE, UPDATE],
      ENROLLMENT: [READ, CREATE, UPDATE],
      CLASSROOM: [READ, CREATE, UPDATE],
      ACADEMIC_STRUCTURE: [READ],
      TIMETABLE: [READ, CREATE, UPDATE],
      EVALUATION: [READ, CREATE, UPDATE],
      GRADE: [READ],
      DOCUMENT: [READ, CREATE],
    },
  },
  {
    name: 'Surveillance',
    description: 'Présences et suivi de la discipline',
    grants: {
      STUDENT: [READ],
      CLASSROOM: [READ],
      TIMETABLE: [READ],
      ATTENDANCE: [READ, CREATE, UPDATE],
    },
  },
  {
    name: 'Évaluations',
    description: 'Évaluations, notes et verrouillage',
    grants: {
      STUDENT: [READ],
      CLASSROOM: [READ],
      EVALUATION: [READ, CREATE, UPDATE],
      GRADE: [READ],
    },
  },
  {
    name: 'Caisse',
    description: 'Encaissements et sessions de caisse',
    grants: {
      STUDENT: [READ],
      FEE: [READ],
      PAYMENT: [READ, CREATE],
      CASH_SESSION: [READ, CREATE, UPDATE],
      DOCUMENT: [READ, CREATE],
    },
  },
  {
    name: 'Comptabilité',
    description: 'Frais, paiements, dépenses et validations',
    grants: {
      FEE: [READ, CREATE, UPDATE],
      PAYMENT: [READ, UPDATE, EXPORT],
      CASH_SESSION: [READ],
      EXPENSE: [READ, CREATE, UPDATE, APPROVE, EXPORT],
      DOCUMENT: [READ, CREATE], // justificatifs de dépenses ; pas de DELETE pour le personnel (invariant testé)
    },
  },
  {
    name: 'Ressources humaines',
    description: 'Gestion des enseignants',
    grants: {
      TEACHER: [READ, CREATE, UPDATE],
    },
  },
]

const DEFAULT_PLAN_CODE = 'STARTER'
const TRIAL_DAYS = 30

export async function provisionSchoolFunctions(tx: Tx, schoolId: string) {
  for (const { name, description } of SYSTEM_FUNCTIONS) {
    await tx.function.upsert({
      where: { schoolId_name: { schoolId, name } },
      create: { schoolId, name, description, isSystem: true },
      update: { description, isSystem: true },
    })
  }

  const functions = await tx.function.findMany({
    where: {
      schoolId,
      isSystem: true,
      name: { in: SYSTEM_FUNCTIONS.map(({ name }) => name) },
    },
    select: { id: true, name: true },
  })
  const idByName = new Map(functions.map(({ id, name }) => [name, id]))

  const permissions = SYSTEM_FUNCTIONS.flatMap(({ name, grants }) => {
    const functionId = idByName.get(name)
    if (!functionId) throw new Error(`Fonction système introuvable : ${name}`)
    return (Object.entries(grants) as [Resource, Action[]][]).flatMap(([resource, actions]) =>
      actions.map((action) => ({ schoolId, functionId, resource, action })),
    )
  })
  await tx.permission.deleteMany({
    where: { schoolId, functionId: { in: functions.map(({ id }) => id) } },
  })
  await tx.permission.createMany({ data: permissions })
}

export async function provisionSchool(
  tx: Tx,
  schoolId: string,
  now = new Date(),
  planCode = DEFAULT_PLAN_CODE,
) {
  await provisionSchoolFunctions(tx, schoolId)

  const plan = await tx.plan.findUnique({ where: { code: planCode, isActive: true } })
  if (!plan) throw new Error(`Plan ${planCode} absent : lancer le seed des plans`)

  const trialEndsAt = new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000)
  await tx.subscription.create({
    data: {
      schoolId,
      planId: plan.id,
      status: 'TRIALING',
      trialEndsAt,
      currentPeriodStart: now,
      currentPeriodEnd: trialEndsAt,
    },
  })
}
