import * as v from 'valibot'

export const memberIdSchema = v.object({ userId: v.pipe(v.string(), v.uuid('Identifiant invalide')) })
export type MemberIdInput = v.InferInput<typeof memberIdSchema>
