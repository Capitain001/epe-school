import * as v from 'valibot'

export const userDeviceIdSchema = v.object({ deviceId: v.pipe(v.string(), v.uuid('Identifiant invalide')) })
export type UserDeviceIdInput = v.InferInput<typeof userDeviceIdSchema>
