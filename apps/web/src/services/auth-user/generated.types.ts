// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types auth-user
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createAuthUser, projectAuthUserName, deleteJustCreatedAuthUser, setMustChangePassword, authUserExistsByEmail } from './database'

export type CreateAuthUserDto = Awaited<ReturnType<typeof createAuthUser>>
export type ProjectAuthUserNameDto = Awaited<ReturnType<typeof projectAuthUserName>>
export type DeleteJustCreatedAuthUserDto = Awaited<ReturnType<typeof deleteJustCreatedAuthUser>>
export type SetMustChangePasswordDto = Awaited<ReturnType<typeof setMustChangePassword>>
export type AuthUserExistsByEmailDto = Awaited<ReturnType<typeof authUserExistsByEmail>>
