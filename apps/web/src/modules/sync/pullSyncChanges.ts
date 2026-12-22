import 'server-only'
import { prisma } from '@/lib/prisma'
import {
  evaluatePullWindow,
  projectChangeToWire,
  REPLICATION_SYNC_ENTITIES,
  TEACHER_SYNC_ENTITIES,
  type SyncEntityName,
  type SyncWireChange,
} from './pullPolicy'

const KNOWN_ENTITIES = new Set<string>(REPLICATION_SYNC_ENTITIES)

export interface PullActor {
  schoolId: string
  userId: string
  isOwnershipScoped: boolean
}

interface ActorScope {
  unrestricted: boolean
  slotIds: Set<string>
  classroomIds: Set<string>
  classSubjectKeys: Set<string>
}

async function resolveActorScope(actor: PullActor): Promise<ActorScope> {
  if (!actor.isOwnershipScoped) {
    return {
      unrestricted: true,
      slotIds: new Set(),
      classroomIds: new Set(),
      classSubjectKeys: new Set(),
    }
  }

  const teacher = await prisma.teacher.findFirst({
    where: { schoolId: actor.schoolId, userId: actor.userId, deletedAt: null },
    select: { id: true },
  })
  if (!teacher) {
    return {
      unrestricted: false,
      slotIds: new Set(),
      classroomIds: new Set(),
      classSubjectKeys: new Set(),
    }
  }

  const [slots, classSubjects] = await Promise.all([
    prisma.timetableSlot.findMany({
      where: { schoolId: actor.schoolId, teacherId: teacher.id, deletedAt: null, isActive: true },
      select: { id: true, classroomId: true, subjectId: true },
    }),
    prisma.classSubject.findMany({
      where: { schoolId: actor.schoolId, teacherId: teacher.id },
      select: { classroomId: true, subjectId: true },
    }),
  ])

  const slotIds = new Set(slots.map((s) => s.id))
  const classroomIds = new Set<string>()
  const classSubjectKeys = new Set<string>()

  for (const s of slots) {
    classroomIds.add(s.classroomId)
    classSubjectKeys.add(`${s.classroomId}:${s.subjectId}`)
  }
  for (const cs of classSubjects) {
    classroomIds.add(cs.classroomId)
    classSubjectKeys.add(`${cs.classroomId}:${cs.subjectId}`)
  }

  return { unrestricted: false, slotIds, classroomIds, classSubjectKeys }
}

/**
 * Charge les entités UPSERT d'une page en 1 requête par type présent, puis applique
 * la projection par acteur (D5) : hors périmètre ou supprimé ⇒ `REMOVE`.
 */
async function projectEntitiesBatch(
  schoolId: string,
  scope: ActorScope,
  idsByEntity: Map<SyncEntityName, string[]>,
): Promise<Map<string, Record<string, unknown>>> {
  const projected = new Map<string, Record<string, unknown>>()
  const put = (entity: SyncEntityName, id: string, data: Record<string, unknown>) => {
    projected.set(`${entity}:${id}`, data)
  }

  const tasks: Promise<void>[] = []

  const slotIds = idsByEntity.get('TimetableSlot')
  if (slotIds?.length) {
    tasks.push(
      prisma.timetableSlot
        .findMany({
          where: { schoolId, id: { in: slotIds }, deletedAt: null, isActive: true },
          select: {
            id: true,
            classroomId: true,
            subjectId: true,
            teacherId: true,
            periodId: true,
            dayOfWeek: true,
          },
        })
        .then((rows) => {
          for (const r of rows) {
            if (!scope.unrestricted && !scope.slotIds.has(r.id)) continue
            put('TimetableSlot', r.id, r)
          }
        }),
    )
  }

  const periodIds = idsByEntity.get('TimePeriod')
  if (periodIds?.length) {
    tasks.push(
      prisma.timePeriod
        .findMany({
          where: { schoolId, id: { in: periodIds } },
          select: { id: true, label: true, order: true, startTime: true, endTime: true, isBreak: true },
        })
        .then((rows) => {
          for (const r of rows) put('TimePeriod', r.id, r)
        }),
    )
  }

  const classroomIds = idsByEntity.get('Classroom')
  if (classroomIds?.length) {
    tasks.push(
      prisma.classroom
        .findMany({
          where: { schoolId, id: { in: classroomIds }, deletedAt: null },
          select: { id: true, academicYearId: true, name: true },
        })
        .then((rows) => {
          for (const r of rows) {
            if (!scope.unrestricted && !scope.classroomIds.has(r.id)) continue
            put('Classroom', r.id, r)
          }
        }),
    )
  }

  const classSubjectIds = idsByEntity.get('ClassSubject')
  if (classSubjectIds?.length) {
    tasks.push(
      prisma.classSubject
        .findMany({
          where: { schoolId, id: { in: classSubjectIds } },
          select: { id: true, classroomId: true, subjectId: true, teacherId: true, coefficient: true },
        })
        .then((rows) => {
          for (const r of rows) {
            if (!scope.unrestricted && !scope.classSubjectKeys.has(`${r.classroomId}:${r.subjectId}`)) continue
            put('ClassSubject', r.id, r)
          }
        }),
    )
  }

  const subjectIds = idsByEntity.get('Subject')
  if (subjectIds?.length) {
    tasks.push(
      prisma.subject
        .findMany({
          where: { schoolId, id: { in: subjectIds } },
          select: { id: true, name: true, code: true },
        })
        .then((rows) => {
          for (const r of rows) put('Subject', r.id, r)
        }),
    )
  }

  const yearIds = idsByEntity.get('AcademicYear')
  if (yearIds?.length) {
    tasks.push(
      prisma.academicYear
        .findMany({
          where: { schoolId, id: { in: yearIds } },
          select: { id: true, name: true, startDate: true, endDate: true, isCurrent: true },
        })
        .then((rows) => {
          for (const r of rows) {
            put('AcademicYear', r.id, {
              id: r.id,
              name: r.name,
              startDate: r.startDate.toISOString(),
              endDate: r.endDate.toISOString(),
              isCurrent: r.isCurrent,
            })
          }
        }),
    )
  }

  const termIds = idsByEntity.get('Term')
  if (termIds?.length) {
    tasks.push(
      prisma.term
        .findMany({
          where: { schoolId, id: { in: termIds } },
          select: { id: true, academicYearId: true, name: true, startDate: true, endDate: true },
        })
        .then((rows) => {
          for (const r of rows) {
            put('Term', r.id, {
              id: r.id,
              academicYearId: r.academicYearId,
              name: r.name,
              startDate: r.startDate.toISOString(),
              endDate: r.endDate.toISOString(),
            })
          }
        }),
    )
  }

  const councilIds = idsByEntity.get('ClassCouncil')
  if (councilIds?.length) {
    tasks.push(
      prisma.classCouncil
        .findMany({
          where: { schoolId, id: { in: councilIds } },
          select: { id: true, classroomId: true, termId: true, isClosed: true },
        })
        .then((rows) => {
          for (const r of rows) {
            if (!scope.unrestricted && !scope.classroomIds.has(r.classroomId)) continue
            put('ClassCouncil', r.id, r)
          }
        }),
    )
  }

  const enrollmentIds = idsByEntity.get('Enrollment')
  if (enrollmentIds?.length) {
    tasks.push(
      prisma.enrollment
        .findMany({
          where: {
            schoolId,
            id: { in: enrollmentIds },
            deletedAt: null,
            status: 'ACTIVE',
            student: { deletedAt: null },
          },
          select: {
            id: true,
            classroomId: true,
            studentId: true,
            status: true,
            student: {
              select: {
                matricule: true,
                user: { select: { firstName: true, lastName: true, avatarUrl: true } },
              },
            },
          },
        })
        .then((rows) => {
          for (const r of rows) {
            if (!scope.unrestricted && !scope.classroomIds.has(r.classroomId)) continue
            put('Enrollment', r.id, {
              id: r.id,
              classroomId: r.classroomId,
              studentId: r.studentId,
              status: r.status,
              matricule: r.student.matricule,
              firstName: r.student.user.firstName,
              lastName: r.student.user.lastName,
              avatarUrl: r.student.user.avatarUrl,
            })
          }
        }),
    )
  }

  const evalIds = idsByEntity.get('Evaluation')
  if (evalIds?.length) {
    tasks.push(
      prisma.evaluation
        .findMany({
          where: { schoolId, id: { in: evalIds }, deletedAt: null },
          select: {
            id: true,
            classroomId: true,
            subjectId: true,
            termId: true,
            type: true,
            title: true,
            coefficient: true,
            maxScore: true,
            heldAt: true,
            isLocked: true,
            updatedAt: true,
          },
        })
        .then((rows) => {
          for (const r of rows) {
            if (!scope.unrestricted && !scope.classSubjectKeys.has(`${r.classroomId}:${r.subjectId}`)) continue
            put('Evaluation', r.id, {
              ...r,
              heldAt: r.heldAt ? r.heldAt.toISOString() : null,
              updatedAt: r.updatedAt.toISOString(),
            })
          }
        }),
    )
  }

  const gradeIds = idsByEntity.get('Grade')
  if (gradeIds?.length) {
    tasks.push(
      prisma.grade
        .findMany({
          where: { schoolId, id: { in: gradeIds } },
          select: {
            id: true,
            evaluationId: true,
            enrollmentId: true,
            score: true,
            status: true,
            remark: true,
            updatedAt: true,
            evaluation: { select: { classroomId: true, subjectId: true, deletedAt: true } },
          },
        })
        .then((rows) => {
          for (const r of rows) {
            if (r.evaluation.deletedAt !== null) continue
            if (
              !scope.unrestricted &&
              !scope.classSubjectKeys.has(`${r.evaluation.classroomId}:${r.evaluation.subjectId}`)
            ) {
              continue
            }
            put('Grade', r.id, {
              id: r.id,
              evaluationId: r.evaluationId,
              enrollmentId: r.enrollmentId,
              score: r.score,
              status: r.status,
              remark: r.remark,
              updatedAt: r.updatedAt.toISOString(),
            })
          }
        }),
    )
  }

  const attendanceIds = idsByEntity.get('Attendance')
  if (attendanceIds?.length) {
    tasks.push(
      prisma.attendance
        .findMany({
          where: { schoolId, id: { in: attendanceIds } },
          select: {
            id: true,
            enrollmentId: true,
            slotId: true,
            date: true,
            status: true,
            minutesLate: true,
            note: true,
            updatedAt: true,
          },
        })
        .then((rows) => {
          for (const r of rows) {
            if (!scope.unrestricted && !scope.slotIds.has(r.slotId)) continue
            put('Attendance', r.id, {
              id: r.id,
              enrollmentId: r.enrollmentId,
              slotId: r.slotId,
              date: r.date.toISOString().slice(0, 10),
              status: r.status,
              minutesLate: r.minutesLate,
              note: r.note,
              updatedAt: r.updatedAt.toISOString(),
            })
          }
        }),
    )
  }

  const documentIds = idsByEntity.get('Document')
  if (documentIds?.length && scope.unrestricted) {
    // Réplication hub → cloud seulement : jamais servi à un acteur limité à ses données (T2b, D14).
    tasks.push(
      prisma.document
        .findMany({
          where: { schoolId, id: { in: documentIds }, deletedAt: null },
          select: {
            id: true,
            resourceType: true,
            resourceId: true,
            uploadedById: true,
            name: true,
            title: true,
            path: true,
            type: true,
            mimeType: true,
            sizeBytes: true,
            contentSha256: true,
            createdAt: true,
          },
        })
        .then((rows) => {
          for (const r of rows) put('Document', r.id, { ...r, createdAt: r.createdAt.toISOString() })
        }),
    )
  }

  await Promise.all(tasks)
  return projected
}

/**
 * `entities` restreint le journal lu : par défaut les seules entités de l'enseignant ; le réplicateur passe
 * `REPLICATION_SYNC_ENTITIES`. Le filtre est dans la requête, pour ne pas polluer la pagination d'un client
 * avec des lignes qu'il ne peut pas utiliser.
 */
export async function pullSyncChanges(
  actor: PullActor,
  since: number,
  limit: number,
  entities: readonly SyncEntityName[] = TEACHER_SYNC_ENTITIES,
) {
  const cursor = await prisma.syncCursor.findUnique({
    where: { schoolId: actor.schoolId },
    select: { lastSeq: true },
  })
  const lastSeq = cursor ? Number(cursor.lastSeq) : 0

  if (since > lastSeq) {
    return {
      schoolId: actor.schoolId,
      reset: true as const,
      changes: [] as SyncWireChange[],
      nextSeq: 0,
      hasMore: false,
    }
  }

  const rows = await prisma.syncChange.findMany({
    where: { schoolId: actor.schoolId, seq: { gt: BigInt(since) }, entity: { in: [...entities] } },
    orderBy: [{ seq: 'asc' }],
    take: limit + 1,
    select: { entity: true, entityId: true, seq: true, op: true },
  })

  const window = evaluatePullWindow({ since, lastSeq, rows, limit })
  const scope = await resolveActorScope(actor)

  const idsByEntity = new Map<SyncEntityName, string[]>()
  for (const row of window.page) {
    if (row.op !== 'UPSERT' || !KNOWN_ENTITIES.has(row.entity)) continue
    const entity = row.entity as SyncEntityName
    const list = idsByEntity.get(entity)
    if (list) list.push(row.entityId)
    else idsByEntity.set(entity, [row.entityId])
  }

  const projectedMap = await projectEntitiesBatch(actor.schoolId, scope, idsByEntity)

  const changes: SyncWireChange[] = []
  for (const row of window.page) {
    if (!KNOWN_ENTITIES.has(row.entity)) continue
    const entity = row.entity as SyncEntityName
    const data = row.op === 'UPSERT' ? (projectedMap.get(`${entity}:${row.entityId}`) ?? null) : null
    changes.push(projectChangeToWire(entity, row.entityId, row.op, data))
  }

  return {
    schoolId: actor.schoolId,
    reset: false as const,
    changes,
    nextSeq: window.nextSeq,
    hasMore: window.hasMore,
  }
}
