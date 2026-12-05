import * as v from 'valibot'
import { INVITABLE_ROLES } from './policy'
import { accountSchema } from '../user/validation'

export const createInvitationSchema = v.object({
  email: v.pipe(v.string(), v.trim(), v.toLowerCase(), v.email('Email invalide')),
  role: v.picklist(INVITABLE_ROLES),
})

export const invitationTokenSchema = v.pipe(v.string(), v.uuid())

// L'email vient de l'invitation, jamais du formulaire.
export const acceptInvitationAccountSchema = v.omit(accountSchema, ['email'])
export const acceptInvitationRequestSchema = v.object({
  account: acceptInvitationAccountSchema,
})
