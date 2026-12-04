import 'server-only'
import { APIError } from 'better-auth/api'
import { auth } from '@/lib/auth'
import type { AccountOutput } from '@/services/user/validation'

/** null si l'email est déjà pris. */
export async function createAccount({ email, password, firstName, lastName }: AccountOutput) {
  try {
    const { user } = await auth.api.signUpEmail({
      body: { email, password, firstName, lastName, name: `${firstName} ${lastName}` },
    })
    return { userId: user.id }
  } catch (error) {
    if (error instanceof APIError && error.body?.code?.startsWith('USER_ALREADY_EXISTS')) return null
    throw error
  }
}
