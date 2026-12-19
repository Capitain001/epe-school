import 'server-only'
import * as v from 'valibot'
import type { PermissionAction, PermissionResource } from '@/generated/prisma/client'
import { authAccess } from '@/services/auth'
import { getSchoolTimezone } from '@/services/school/server'
import { getTodayInTimezone } from '@/services/attendance/policy'
import { recordAttendanceSchema } from '@/services/attendance/validation'
import { mapAttendanceResultToOutcome, replayResponseFromReceipt } from '@/services/sync-receipt/policy'
import { findSyncReceipt, recordSyncReceipt } from '@/services/sync-receipt/server'
import { applyAttendanceOperation } from '@/modules/attendance-sync/applyAttendanceOperation'
import {
  applyEvaluationOperation,
  syncEvaluationPayloadSchema,
} from '@/modules/evaluation/applyEvaluationOperation'
import {
  applyGradeOperation,
  syncGradePayloadSchema,
} from '@/modules/evaluation/applyGradeOperation'

const uuid = v.pipe(v.string(), v.uuid('Identifiant opération invalide'))

export const syncPushBatchSchema = v.object({
  operations: v.pipe(
    v.array(
      v.object({
        operationId: uuid,
        type: v.pipe(v.string(), v.minLength(1)),
        payload: v.unknown(),
        dependsOn: v.optional(v.nullable(uuid)),
      }),
    ),
    v.maxLength(200, 'Lot trop volumineux (max 200 opérations)'),
  ),
})

export type SyncPushOperationResult = {
  operationId: string
  rejectedReason: string | null
  updatedAt?: string
  currentUpdatedAt?: string
}

interface PushHandlerContext {
  schoolId: string
  userId: string
  isOwnershipScoped: boolean
  today: string
}

interface PushHandler {
  resource: string
  permission: { resource: PermissionResource; action: PermissionAction }
  ownershipRoles: NonNullable<Parameters<typeof authAccess>[0]>['ownershipRoles']
  execute: (
    ctx: PushHandlerContext,
    payload: unknown,
  ) => Promise<
    | {
        ok: true
        result: Omit<SyncPushOperationResult, 'operationId'>
        outcome: 'APPLIED' | 'CONFLICT_SERVER_WINS' | 'REJECTED'
      }
    | { ok: false; rejectedReason: string }
  >
}

const PUSH_HANDLERS: Record<string, PushHandler> = {
  ATTENDANCE: {
    resource: 'ATTENDANCE',
    permission: { resource: 'ATTENDANCE', action: 'CREATE' },
    ownershipRoles: ['TEACHER'],
    execute: async (ctx, payload) => {
      const parsed = v.safeParse(recordAttendanceSchema, payload)
      if (!parsed.success) {
        return { ok: false, rejectedReason: 'Données invalides' }
      }
      const outcomeResult = await applyAttendanceOperation(ctx, parsed.output)
      return {
        ok: true,
        result: outcomeResult,
        outcome: mapAttendanceResultToOutcome(outcomeResult),
      }
    },
  },
  EVALUATION: {
    resource: 'EVALUATION',
    permission: { resource: 'EVALUATION', action: 'CREATE' },
    ownershipRoles: ['TEACHER'],
    execute: async (ctx, payload) => {
      const parsed = v.safeParse(syncEvaluationPayloadSchema, payload)
      if (!parsed.success) {
        return { ok: false, rejectedReason: parsed.issues[0]?.message ?? 'Données invalides' }
      }
      const outcomeResult = await applyEvaluationOperation(ctx, parsed.output)
      return {
        ok: true,
        result: outcomeResult,
        outcome: mapAttendanceResultToOutcome(outcomeResult),
      }
    },
  },
  GRADE: {
    resource: 'GRADE',
    permission: { resource: 'GRADE', action: 'CREATE' },
    ownershipRoles: ['TEACHER'],
    execute: async (ctx, payload) => {
      const parsed = v.safeParse(syncGradePayloadSchema, payload)
      if (!parsed.success) {
        return { ok: false, rejectedReason: parsed.issues[0]?.message ?? 'Données invalides' }
      }
      const outcomeResult = await applyGradeOperation(ctx, parsed.output)
      return {
        ok: true,
        result: outcomeResult,
        outcome: mapAttendanceResultToOutcome(outcomeResult),
      }
    },
  },
}

/**
 * Exécute un lot d'opérations dans l'ordre via le registre `type → handler` (D7b, D8c).
 * - Chaque handler vérifie sa propre permission RBAC.
 * - Si une opération parente (`dependsOn`) a été rejetée, les opérations dépendantes
 *   sont rejetées avec le motif « Évaluation rejetée : <motif> » (D8c).
 */
export async function executeSyncPushBatch(input: {
  schoolId: string
  userId: string
  deviceId: string
  operations: readonly {
    operationId: string
    type: string
    payload: unknown
    dependsOn?: string | null
  }[]
}): Promise<SyncPushOperationResult[]> {
  const today = getTodayInTimezone(await getSchoolTimezone(input.schoolId))
  const authByType = new Map<string, { allowed: boolean; isOwnershipScoped: boolean }>()
  const rejectedByOperationId = new Map<string, string>()
  const results: SyncPushOperationResult[] = []

  for (const op of input.operations) {
    const handler = PUSH_HANDLERS[op.type]
    if (!handler) {
      const reason = `Type d'opération inconnu : ${op.type}`
      rejectedByOperationId.set(op.operationId, reason)
      results.push({ operationId: op.operationId, rejectedReason: reason })
      continue
    }

    // D8c : propagation du rejet d'une opération parente (ex. EVALUATION → GRADE)
    if (op.dependsOn && rejectedByOperationId.has(op.dependsOn)) {
      const parentReason = rejectedByOperationId.get(op.dependsOn)!
      const reason = `Évaluation rejetée : ${parentReason}`
      rejectedByOperationId.set(op.operationId, reason)
      await recordSyncReceipt({
        schoolId: input.schoolId,
        deviceId: input.deviceId,
        clientMutationId: op.operationId,
        resource: handler.resource,
        outcome: 'REJECTED',
      })
      results.push({ operationId: op.operationId, rejectedReason: reason })
      continue
    }

    let permState = authByType.get(op.type)
    if (!permState) {
      const check = await authAccess({
        permission: handler.permission,
        ownershipRoles: handler.ownershipRoles,
      })
      permState = {
        allowed: Boolean(check.data && check.data.schoolId === input.schoolId),
        isOwnershipScoped: check.data?.isOwnershipScoped ?? true,
      }
      authByType.set(op.type, permState)
    }

    if (!permState.allowed) {
      const reason = 'Permission insuffisante'
      rejectedByOperationId.set(op.operationId, reason)
      results.push({ operationId: op.operationId, rejectedReason: reason })
      continue
    }

    const existingReceipt = await findSyncReceipt(input.schoolId, input.deviceId, op.operationId)
    if (existingReceipt) {
      const replayed = replayResponseFromReceipt(existingReceipt.outcome)
      if (replayed.rejectedReason) {
        rejectedByOperationId.set(op.operationId, replayed.rejectedReason)
      }
      results.push({ operationId: op.operationId, ...replayed })
      continue
    }

    try {
      const outcome = await handler.execute(
        {
          schoolId: input.schoolId,
          userId: input.userId,
          isOwnershipScoped: permState.isOwnershipScoped,
          today,
        },
        op.payload,
      )
      if (!outcome.ok) {
        rejectedByOperationId.set(op.operationId, outcome.rejectedReason)
        results.push({ operationId: op.operationId, rejectedReason: outcome.rejectedReason })
        continue
      }

      if (outcome.result.rejectedReason) {
        rejectedByOperationId.set(op.operationId, outcome.result.rejectedReason)
      }

      await recordSyncReceipt({
        schoolId: input.schoolId,
        deviceId: input.deviceId,
        clientMutationId: op.operationId,
        resource: handler.resource,
        outcome: outcome.outcome,
      })
      results.push({ operationId: op.operationId, ...outcome.result })
    } catch (error) {
      // Panne technique : pas de résultat, l'app renverra l'opération au prochain cycle.
      console.error('sync push', op.type, error)
    }
  }

  return results
}
