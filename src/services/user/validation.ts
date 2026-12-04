//src\services\user\validation.ts
import * as v from 'valibot'

const personName = v.pipe(v.string(), v.trim(), v.minLength(1, 'Nom requis'), v.maxLength(100))

export const accountSchema = v.object({
  email: v.pipe(v.string(), v.trim(), v.toLowerCase(), v.email('Email invalide')),
  password: v.pipe(v.string(), v.minLength(8, '8 caractères minimum'), v.maxLength(128)),
  firstName: personName,
  lastName: personName,
})
export type AccountOutput = v.InferOutput<typeof accountSchema>
