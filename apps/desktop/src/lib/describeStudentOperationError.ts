// Transforme l'échec d'une action (code stable + paramètres) en phrase pour l'utilisateur. Fonction pure.
import {
  UNEXPECTED_ERROR_CODE,
  isGenericErrorCode,
  isStudentOperationErrorCode,
  type RpcErrorParams,
} from '@epe/types'
import { NOTHING_WRITTEN, SOMETHING_WRITTEN, STUDENT_ERROR_MESSAGES, UNEXPECTED_ERROR } from './studentErrorMessages'

/** Branche `{ error }` d'un retour d'action. */
export type OperationFailure = { error?: string; code?: string; params?: RpcErrorParams }

export type StudentOperationErrorText = {
  /** Ce qui s'est passé, puis si quelque chose a été écrit (sauf texte serveur d'une action non migrée). */
  message: string
  /** Quoi faire ; null pour le texte serveur d'une action non migrée. */
  action: string | null
  /** true : quelque chose a été écrit ; false : rien ; null : inconnu (action non migrée). */
  written: boolean | null
  /** Code court à communiquer au support, pour une erreur imprévue seulement. */
  reference: string | null
}

const REFERENCE_MAX_LENGTH = 40

function unexpected(reference: string, written: boolean): StudentOperationErrorText {
  return {
    message: `${UNEXPECTED_ERROR.message({})} ${written ? SOMETHING_WRITTEN : NOTHING_WRITTEN}`,
    action: UNEXPECTED_ERROR.action,
    written,
    reference,
  }
}

/** Le serveur peut déclarer qu'une écriture a abouti avant l'échec (`params.written`) ; par défaut, rien n'a été écrit. */
const wasWritten = (params: RpcErrorParams | undefined) => params?.written === true

/**
 * - code du catalogue → phrase du catalogue (+ action, + « rien n'a été modifié ») ;
 * - code générique ou absent, avec un texte serveur → ce texte tel quel (action non migrée) ;
 * - `SERVER`, code inconnu, ou ni code ni texte → erreur imprévue avec code de référence.
 */
export function describeStudentOperationError(failure: OperationFailure): StudentOperationErrorText {
  const { code, error, params } = failure
  if (isStudentOperationErrorCode(code)) {
    const entry = STUDENT_ERROR_MESSAGES[code]
    const written = wasWritten(params)
    return {
      message: `${entry.message(params ?? {})} ${written ? SOMETHING_WRITTEN : NOTHING_WRITTEN}`,
      action: entry.action,
      written,
      reference: null,
    }
  }

  const serverText = typeof error === 'string' ? error.trim() : ''
  if (code === undefined || isGenericErrorCode(code)) {
    if (serverText) return { message: serverText, action: null, written: null, reference: null }
    return unexpected(code ?? 'SANS-CODE', wasWritten(params))
  }

  // `SERVER` ou un code que ce bureau ne connaît pas (serveur plus récent) : jamais le texte technique.
  const reference = code === UNEXPECTED_ERROR_CODE ? code : code.slice(0, REFERENCE_MAX_LENGTH)
  return unexpected(reference, wasWritten(params))
}

/** Une seule chaîne pour les écrans qui affichent une ligne d'erreur : phrase, action, puis code de référence. */
export function formatStudentOperationError(text: StudentOperationErrorText): string {
  return [text.message, text.action, text.reference ? `Code : ${text.reference}.` : null].filter(Boolean).join(' ')
}
