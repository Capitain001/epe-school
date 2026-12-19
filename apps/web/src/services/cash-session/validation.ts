import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import { CASH_SESSION_LIMITS } from './constants'
import type { CloseCashSessionData, OpenCashSessionData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))

export const openCashSessionSchema = v.object({
  initialBalance: v.pipe(v.number(), v.minValue(0, 'Le fonds de caisse initial doit être positif ou nul')),
  notes: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(CASH_SESSION_LIMITS.MAX_NOTES_LENGTH))),
} satisfies Record<keyof OpenCashSessionData, unknown>)

export type OpenCashSessionInput = v.InferInput<typeof openCashSessionSchema>
export type OpenCashSessionOutput = v.InferOutput<typeof openCashSessionSchema>

export const closeCashSessionDataSchema = v.object({
  finalActualBalance: v.pipe(v.number(), v.minValue(0, 'Le montant compté doit être positif ou nul')),
  notes: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(CASH_SESSION_LIMITS.MAX_NOTES_LENGTH))),
} satisfies Record<keyof CloseCashSessionData, unknown>)

export type CloseCashSessionDataInput = v.InferInput<typeof closeCashSessionDataSchema>
export type CloseCashSessionDataOutput = v.InferOutput<typeof closeCashSessionDataSchema>

export const closeCashSessionSchema = validateWithId('cashSessionId', closeCashSessionDataSchema)

export type CloseCashSessionInput = v.InferInput<typeof closeCashSessionSchema>
export type CloseCashSessionOutput = v.InferOutput<typeof closeCashSessionSchema>

export const listCashSessionsSchema = v.optional(
  v.object({
    cashierId: v.optional(id),
    onlyOpen: v.optional(v.boolean()),
    limit: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(CASH_SESSION_LIMITS.MAX_LIST_LIMIT))),
  }),
)

export type ListCashSessionsInput = v.InferInput<typeof listCashSessionsSchema>
