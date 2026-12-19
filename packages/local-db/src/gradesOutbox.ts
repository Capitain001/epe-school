import type { LocalDatabase } from './localDatabase.types.ts'

export type LocalEvaluationType = 'INTERROGATION' | 'DEVOIR' | 'COMPOSITION' | 'EXAMEN_BLANC'
export type LocalGradeStatus = 'GRADED' | 'ABSENT' | 'EXCUSED' | 'NOT_GRADED'

export const LOCAL_EVALUATION_MAX_SCORE = 100
export const LOCAL_EVALUATION_MAX_COEFFICIENT = 10
export const LOCAL_GRADE_MAX_REMARK = 300

export type SaveLocalEvaluationInput = {
  id?: string
  classroomId: string
  subjectId: string
  termId: string
  type: LocalEvaluationType
  title?: string | null
  coefficient: number
  maxScore: number
  heldAt?: string | null
}

export type RecordLocalGradeInput = {
  evaluationId: string
  enrollmentId: string
  status: LocalGradeStatus
  score?: number | null
  remark?: string | null
}

export function buildEvaluationEntityKey(evaluationId: string) {
  return `evaluation:${evaluationId}`
}

export function buildGradeEntityKey(evaluationId: string, enrollmentId: string) {
  return `grade:${evaluationId}:${enrollmentId}`
}

/** Génère un UUID v7 (RFC 9562) côté client pour les évaluations créées hors ligne (D8b). */
export function generateUuidV7(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  const now = BigInt(Date.now())
  bytes[0] = Number((now >> 40n) & 0xffn)
  bytes[1] = Number((now >> 32n) & 0xffn)
  bytes[2] = Number((now >> 24n) & 0xffn)
  bytes[3] = Number((now >> 16n) & 0xffn)
  bytes[4] = Number((now >> 8n) & 0xffn)
  bytes[5] = Number(now & 0xffn)
  bytes[6] = (bytes[6]! & 0x0f) | 0x70
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/** Contrôle immédiat côté client des bornes d'évaluation (miroir de D11b). */
export function validateLocalEvaluationInput(input: {
  maxScore: number
  coefficient: number
  title?: string | null
}): string | null {
  if (!Number.isFinite(input.maxScore) || input.maxScore <= 0 || input.maxScore > LOCAL_EVALUATION_MAX_SCORE) {
    return `Le barème doit être compris entre 0 et ${LOCAL_EVALUATION_MAX_SCORE}.`
  }
  if (
    !Number.isFinite(input.coefficient) ||
    input.coefficient <= 0 ||
    input.coefficient > LOCAL_EVALUATION_MAX_COEFFICIENT
  ) {
    return `Le coefficient doit être compris entre 0 et ${LOCAL_EVALUATION_MAX_COEFFICIENT}.`
  }
  if (input.title && input.title.trim().length > 160) {
    return 'Le titre ne doit pas dépasser 160 caractères.'
  }
  return null
}

/** Contrôle immédiat côté client d'une saisie de note (miroir de D11). */
export function validateLocalGradeInput(input: {
  status: LocalGradeStatus
  score?: number | null
  maxScore: number
  remark?: string | null
}): string | null {
  if (input.status === 'GRADED') {
    if (input.score === null || input.score === undefined || Number.isNaN(input.score)) {
      return 'Une note est obligatoire lorsque le statut est « Noté ».'
    }
    if (input.score < 0 || input.score > input.maxScore) {
      return `La note doit être comprise entre 0 et ${input.maxScore}.`
    }
  } else if (input.score !== null && input.score !== undefined) {
    return 'Aucune note numérique pour un statut autre que « Noté ».'
  }
  if (input.remark && input.remark.trim().length > LOCAL_GRADE_MAX_REMARK) {
    return `L’appréciation ne doit pas dépasser ${LOCAL_GRADE_MAX_REMARK} caractères.`
  }
  return null
}

/** Crée ou modifie une évaluation localement et l'ajoute à la file sortante (`EVALUATION`). */
export async function saveEvaluationLocally(db: LocalDatabase, input: SaveLocalEvaluationInput) {
  const error = validateLocalEvaluationInput(input)
  if (error) throw new Error(error)

  const id = input.id ?? generateUuidV7()
  const [existing] = await db.query<{ server_updated_at: string | null }>({
    sql: 'SELECT server_updated_at FROM evaluation WHERE id = ?',
    values: [id],
  })
  const baseUpdatedAt = existing?.server_updated_at ?? null
  const operationId = crypto.randomUUID()
  const payload = {
    id,
    classroomId: input.classroomId,
    subjectId: input.subjectId,
    termId: input.termId,
    type: input.type,
    title: input.title?.trim() || null,
    coefficient: input.coefficient,
    maxScore: input.maxScore,
    heldAt: input.heldAt ?? null,
  }

  await db.runInTransaction([
    {
      sql: `INSERT INTO evaluation
              (id, classroom_id, subject_id, term_id, type, title, coefficient, max_score, held_at, is_locked, server_updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
            ON CONFLICT (id)
            DO UPDATE SET title = excluded.title, coefficient = excluded.coefficient,
              max_score = excluded.max_score, held_at = excluded.held_at`,
      values: [
        id,
        payload.classroomId,
        payload.subjectId,
        payload.termId,
        payload.type,
        payload.title,
        payload.coefficient,
        payload.maxScore,
        payload.heldAt,
        baseUpdatedAt,
      ],
    },
    {
      sql: `INSERT OR REPLACE INTO outbox (entity_key, operation_id, type, payload, base_updated_at, depends_on, created_at)
            VALUES (?, ?, 'EVALUATION', ?, ?, NULL, ?)`,
      values: [
        buildEvaluationEntityKey(id),
        operationId,
        JSON.stringify(payload),
        baseUpdatedAt,
        new Date().toISOString(),
      ],
    },
  ])

  return { id, operationId }
}

/**
 * Enregistre une note localement et la place en outbox (`GRADE`).
 * Si l'évaluation a été créée hors ligne et est encore en attente dans `outbox`,
 * pose `depends_on` vers son `operation_id` (D8c).
 */
export async function recordGradeLocally(db: LocalDatabase, input: RecordLocalGradeInput) {
  const [evalRow] = await db.query<{ max_score: number; is_locked: number }>({
    sql: 'SELECT max_score, is_locked FROM evaluation WHERE id = ?',
    values: [input.evaluationId],
  })
  if (!evalRow) throw new Error('Évaluation introuvable localement.')
  if (evalRow.is_locked) throw new Error('Évaluation verrouillée.')

  const normalizedScore = input.status === 'GRADED' ? (input.score ?? null) : null
  const normalizedRemark = input.remark?.trim() || null
  const error = validateLocalGradeInput({
    status: input.status,
    score: normalizedScore,
    maxScore: evalRow.max_score,
    remark: normalizedRemark,
  })
  if (error) throw new Error(error)

  const [existingGrade] = await db.query<{ server_updated_at: string | null }>({
    sql: 'SELECT server_updated_at FROM grade WHERE evaluation_id = ? AND enrollment_id = ?',
    values: [input.evaluationId, input.enrollmentId],
  })
  const baseUpdatedAt = existingGrade?.server_updated_at ?? null

  const [pendingEvalOp] = await db.query<{ operation_id: string }>({
    sql: 'SELECT operation_id FROM outbox WHERE entity_key = ? AND rejected_reason IS NULL',
    values: [buildEvaluationEntityKey(input.evaluationId)],
  })
  const dependsOn = pendingEvalOp?.operation_id ?? null

  const operationId = crypto.randomUUID()
  const payload = {
    evaluationId: input.evaluationId,
    enrollmentId: input.enrollmentId,
    status: input.status,
    score: normalizedScore,
    remark: normalizedRemark,
  }

  await db.runInTransaction([
    {
      sql: `INSERT INTO grade (id, evaluation_id, enrollment_id, score, status, remark, server_updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (evaluation_id, enrollment_id)
            DO UPDATE SET score = excluded.score, status = excluded.status, remark = excluded.remark`,
      values: [
        crypto.randomUUID(),
        payload.evaluationId,
        payload.enrollmentId,
        payload.score,
        payload.status,
        payload.remark,
        baseUpdatedAt,
      ],
    },
    {
      sql: `INSERT OR REPLACE INTO outbox (entity_key, operation_id, type, payload, base_updated_at, depends_on, created_at)
            VALUES (?, ?, 'GRADE', ?, ?, ?, ?)`,
      values: [
        buildGradeEntityKey(payload.evaluationId, payload.enrollmentId),
        operationId,
        JSON.stringify(payload),
        baseUpdatedAt,
        dependsOn,
        new Date().toISOString(),
      ],
    },
  ])

  return { operationId, dependsOn }
}

export async function acknowledgeSyncedEvaluationOperation(
  db: LocalDatabase,
  operationId: string,
  evaluationId: string,
  updatedAt: string,
) {
  await db.runInTransaction([
    {
      sql: `UPDATE evaluation SET server_updated_at = ?
            WHERE id = ? AND (server_updated_at IS NULL OR server_updated_at < ?)`,
      values: [updatedAt, evaluationId, updatedAt],
    },
    { sql: 'DELETE FROM outbox WHERE operation_id = ?', values: [operationId] },
    {
      sql: 'UPDATE outbox SET depends_on = NULL WHERE depends_on = ?',
      values: [operationId],
    },
  ])
}

export async function acknowledgeSyncedGradeOperation(
  db: LocalDatabase,
  operationId: string,
  evaluationId: string,
  enrollmentId: string,
  updatedAt: string,
) {
  const entityKey = buildGradeEntityKey(evaluationId, enrollmentId)
  await db.runInTransaction([
    {
      sql: `UPDATE grade SET server_updated_at = ?
            WHERE evaluation_id = ? AND enrollment_id = ?
              AND (server_updated_at IS NULL OR server_updated_at < ?)`,
      values: [updatedAt, evaluationId, enrollmentId, updatedAt],
    },
    { sql: 'DELETE FROM outbox WHERE operation_id = ?', values: [operationId] },
    {
      sql: `UPDATE outbox SET base_updated_at = ?
            WHERE entity_key = ? AND rejected_reason IS NULL AND operation_id != ?
              AND (base_updated_at IS NULL OR base_updated_at < ?)`,
      values: [updatedAt, entityKey, operationId, updatedAt],
    },
  ])
}

export async function markEvaluationOutboxRejected(
  db: LocalDatabase,
  operationId: string,
  reason: string,
  conflict?: { evaluationId: string; currentUpdatedAt: string },
) {
  const statements = [
    { sql: 'UPDATE outbox SET rejected_reason = ? WHERE operation_id = ?', values: [reason, operationId] },
  ]
  if (conflict) {
    statements.push({
      sql: `UPDATE evaluation SET server_updated_at = ?
            WHERE id = ? AND (server_updated_at IS NULL OR server_updated_at < ?)`,
      values: [conflict.currentUpdatedAt, conflict.evaluationId, conflict.currentUpdatedAt],
    })
  }
  await db.runInTransaction(statements)
}

export async function markGradeOutboxRejected(
  db: LocalDatabase,
  operationId: string,
  reason: string,
  conflict?: { evaluationId: string; enrollmentId: string; currentUpdatedAt: string },
) {
  const statements = [
    { sql: 'UPDATE outbox SET rejected_reason = ? WHERE operation_id = ?', values: [reason, operationId] },
  ]
  if (conflict) {
    statements.push({
      sql: `UPDATE grade SET server_updated_at = ?
            WHERE evaluation_id = ? AND enrollment_id = ?
              AND (server_updated_at IS NULL OR server_updated_at < ?)`,
      values: [conflict.currentUpdatedAt, conflict.evaluationId, conflict.enrollmentId, conflict.currentUpdatedAt],
    })
  }
  await db.runInTransaction(statements)
}

/** Permet à l'enseignant d'abandonner une note rejetée/en conflit pour reprendre la valeur serveur (D9). */
export async function dismissRejectedGradeOutbox(
  db: LocalDatabase,
  evaluationId: string,
  enrollmentId: string,
) {
  await db.runInTransaction([
    {
      sql: 'DELETE FROM outbox WHERE entity_key = ? AND rejected_reason IS NOT NULL',
      values: [buildGradeEntityKey(evaluationId, enrollmentId)],
    },
  ])
}
