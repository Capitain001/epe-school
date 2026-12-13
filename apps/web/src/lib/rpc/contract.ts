import type { ApiClientOf, ApiInput, ApiOutput } from '@epe/types'
import type { ACTIONS } from './actions'

/** Contrat typé exposé aux clients (Tauri, etc.) : mêmes signatures que les actions serveur. */
export type ApiClient = ApiClientOf<typeof ACTIONS>
export type RpcActionName = keyof typeof ACTIONS
export type RpcInput<K extends RpcActionName> = ApiInput<(typeof ACTIONS)[K]>
export type RpcOutput<K extends RpcActionName> = ApiOutput<(typeof ACTIONS)[K]>
