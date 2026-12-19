import * as v from 'valibot'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))

export const announcementDeliveriesFilterSchema = id
export const markDeliveryReadSchema = v.object({ deliveryId: id })
export type MarkDeliveryReadInput = v.InferInput<typeof markDeliveryReadSchema>
