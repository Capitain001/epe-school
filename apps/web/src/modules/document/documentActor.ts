import 'server-only'
import { getUserPermissionsInSchool } from '@/services/user-function/server'
import { getActiveUserSchoolRoles } from '@/services/user-school/server'
import type { DocumentActor } from '@/services/document/policy'

export type DocumentRequester = { userId: string; schoolId: string }
export type DocumentFailure = { error: string; status: 400 | 403 | 404 | 413 | 500 }

/** Rôles et droits de l'acteur dans l'école, pour les fonctions pures de services/document/policy.ts. */
export async function loadDocumentActor({ userId, schoolId }: DocumentRequester): Promise<DocumentActor> {
  const [roles, permissions] = await Promise.all([getActiveUserSchoolRoles(schoolId, userId), getUserPermissionsInSchool(schoolId, userId)])
  return { roles, permissions }
}
