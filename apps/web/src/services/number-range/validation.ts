import * as v from 'valibot'
import { NUMBER_SEQUENCE_KINDS } from './constants'
import type { ConsumeNumberRangeData, IssueNumberRangeData } from './types'

const deviceId = v.pipe(v.string(), v.trim(), v.minLength(1, 'Identifiant d’appareil requis'), v.maxLength(120))
const sequence = v.picklist(NUMBER_SEQUENCE_KINDS, 'Séquence invalide')
const rangeSize = v.optional(v.pipe(v.number(), v.integer(), v.minValue(1, 'Taille minimale 1'), v.maxValue(10000)))

export const issueNumberRangeSchema = v.object({
  sequence,
  deviceId,
  size: rangeSize,
} satisfies Record<keyof IssueNumberRangeData, unknown>)

export type IssueNumberRangeInput = v.InferInput<typeof issueNumberRangeSchema>
export type IssueNumberRangeOutput = v.InferOutput<typeof issueNumberRangeSchema>

export const consumeNumberRangeSchema = v.object({
  sequence,
  deviceId,
  autoIssueSize: rangeSize,
} satisfies Record<keyof ConsumeNumberRangeData, unknown>)

export type ConsumeNumberRangeInput = v.InferInput<typeof consumeNumberRangeSchema>
export type ConsumeNumberRangeOutput = v.InferOutput<typeof consumeNumberRangeSchema>

export const numberRangesFilterSchema = v.optional(sequence)
