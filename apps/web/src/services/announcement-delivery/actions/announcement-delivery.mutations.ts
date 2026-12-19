'use server'

import * as v from 'valibot'
import { authAccess } from '@/services/auth'
import { buildError } from '@/utils/server/error'
import { markAnnouncementDeliveryRead } from '../database'
import { markDeliveryReadSchema, type MarkDeliveryReadInput } from '../validation'

/** Accusé de lecture par le destinataire authentifié (aucune permission admin requise). */
export async function markAnnouncementDeliveryReadAction(input: MarkDeliveryReadInput) {
  const auth = await authAccess()
  if (!auth.data) return { error: auth.error }

  const parsed = v.safeParse(markDeliveryReadSchema, input)
  if (!parsed.success) return { error: parsed.issues[0]?.message ?? 'Identifiant invalide' }

  try {
    return {
      data: await markAnnouncementDeliveryRead(parsed.output.deliveryId, auth.data.schoolId, auth.data.user.id),
    }
  } catch (error) {
    return buildError(error)
  }
}
