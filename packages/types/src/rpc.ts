// Contrat RPC partagé : aucun import Prisma ni serveur ici.
import type { RpcErrorParams } from './errors.ts'

/**
 * Forme de retour conventionnelle des actions : { data } ou { error }.
 * `code` est stable (voir errors.ts) ; `params` porte ce dont la phrase a besoin (nom, effectif…).
 * `error` reste un texte français lisible : repli pour les clients qui ne connaissent pas le code.
 */
export type RpcResult<T> = { data: T } | { error: string; code?: string; params?: RpcErrorParams }

/** Registre d'actions : chaque action reçoit au plus un argument (objet d'entrée). */
export type RpcActionMap = Record<string, (input?: never) => Promise<unknown>>

/** Client typé dérivé du registre serveur (mêmes signatures). */
export type ApiClientOf<A extends Record<string, (...args: never[]) => Promise<unknown>>> = {
  [K in keyof A]: A[K]
}

export type ApiInput<F> = F extends (input: infer I, ...rest: never[]) => unknown ? I : never
export type ApiOutput<F> = F extends (...args: never[]) => Promise<infer R> ? R : never

/** En-tête indiquant l'école de la base locale de l'appareil (refus si l'école active diffère). */
export const LOCAL_SCHOOL_HEADER = 'x-local-school-id'

/**
 * Garde de type pour les retours d'actions { data } | { error }.
 * TS normalise les unions d'objets littéraux (`data?: undefined`), ce qui casse `'data' in r`.
 */
export function hasData<R>(result: R): result is Extract<R, { data: unknown }> {
  return !!result && typeof result === 'object' && (result as { data?: unknown }).data !== undefined
}
