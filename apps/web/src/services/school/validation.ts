//src\services\school\validation.ts
import * as v from 'valibot'

export const PLAN_CODES = ['STARTER', 'STANDARD', 'PREMIUM'] as const
export type PlanCode = (typeof PLAN_CODES)[number]

export const registerSchoolSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.minLength(2, 'Nom requis'), v.maxLength(150)),
  type: v.picklist(['PUBLIC', 'PRIVE', 'CONFESSIONNEL']),
  country: v.pipe(v.string(), v.regex(/^[A-Z]{2}$/, 'Code pays invalide')),
  planCode: v.optional(v.picklist(PLAN_CODES), 'STARTER'),
})
export type RegisterSchoolOutput = v.InferOutput<typeof registerSchoolSchema>
