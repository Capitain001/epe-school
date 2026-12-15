import * as v from 'valibot'

export const userSessionIdSchema = v.object({ sessionId: v.pipe(v.string(), v.uuid('Identifiant invalide')) })
export type UserSessionIdInput = v.InferInput<typeof userSessionIdSchema>
