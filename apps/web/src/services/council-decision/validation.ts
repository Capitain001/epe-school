import * as v from 'valibot'
import { COUNCIL_DISTINCTIONS } from './constants'
import type { SaveCouncilDecisionData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))

export const saveCouncilDecisionSchema = v.object({
  councilId: id,
  enrollmentId: id,
  distinction: v.optional(v.nullable(v.picklist(COUNCIL_DISTINCTIONS, 'Distinction invalide'))),
  appreciation: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(1000)))),
} satisfies Record<keyof SaveCouncilDecisionData, unknown>)

export type SaveCouncilDecisionInput = v.InferInput<typeof saveCouncilDecisionSchema>
export type SaveCouncilDecisionOutput = v.InferOutput<typeof saveCouncilDecisionSchema>

export const councilDecisionsFilterSchema = id
