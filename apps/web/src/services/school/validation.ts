//src\services\school\validation.ts
import * as v from 'valibot'

export const registerSchoolSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.minLength(2, 'Nom requis'), v.maxLength(150)),
  type: v.picklist(['PUBLIC', 'PRIVE', 'CONFESSIONNEL']),
  country: v.pipe(v.string(), v.regex(/^[A-Z]{2}$/, 'Code pays invalide')),
})
export type RegisterSchoolOutput = v.InferOutput<typeof registerSchoolSchema>
