// src/utils/server/error.ts
// Erreur typée portant un code, lue uniquement dans les actions via buildError().
// Levée par tryConstraint() (utils/server/prisma.ts) et par les mutations database/.
import type { RpcErrorParams, StudentOperationErrorCode } from '@epe/types'
import { ERRORS, ERROR_CODES } from '@/config'
import type { ErrorCode } from '@/config'

export type ErrorType = {
  message: string
  code: ErrorCode
  /** Code stable du domaine (voir @epe/types) : c'est lui que le client transforme en phrase. */
  reason?: StudentOperationErrorCode
  /** Ce dont la phrase a besoin (nom, effectif…) : jamais de donnée technique. */
  params?: RpcErrorParams
}

// Hérite de Error : le code qui lit déjà e.message continue de fonctionner.
// `code` reste le code générique (CONFLICT, NOT_FOUND…) lu par le serveur lui-même ;
// `reason` est le code stable exposé au client.
export class AppError extends Error {
  readonly code: ErrorCode
  readonly reason?: StudentOperationErrorCode
  readonly params?: RpcErrorParams

  constructor({ message, code, reason, params }: ErrorType) {
    super(message)
    this.code = code
    this.reason = reason
    this.params = params
  }
}

type ErrorBody = { error: string; code: string; params?: RpcErrorParams }

// Seul endroit où une erreur devient la branche erreur d'ApiResponse.
// Une erreur non typée ne fuite jamais son message technique vers le client.
export function buildError(error: unknown): ErrorBody {
  if (error instanceof AppError) {
    const body: ErrorBody = { error: error.message, code: error.reason ?? error.code }
    if (error.params) body.params = error.params
    return body
  }
  return { error: ERRORS.SERVER, code: ERROR_CODES.SERVER }
}

// Refus de la validation d'entrée (Valibot) : le premier message du schéma voyage dans `params.detail`.
export function validationError(detail: string | undefined, fallback = 'Données invalides'): ErrorBody {
  const message = detail ?? fallback
  return { error: message, code: 'VALIDATION_FAILED', params: { detail: message } }
}

/**
 * Travail exécuté APRÈS la validation d'une écriture (invalidation de cache…). S'il échoue, les données sont déjà
 * enregistrées : l'erreur déclare `written: true` pour que le client ne dise pas « rien n'a été modifié ».
 */
export async function afterCommit<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work()
  } catch (error) {
    console.error('[after-commit]', error)
    throw new AppError({ message: ERRORS.SERVER, code: ERROR_CODES.SERVER, params: { written: true } })
  }
}
