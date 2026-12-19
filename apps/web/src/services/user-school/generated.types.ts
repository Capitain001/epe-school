// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types user-school
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { activateUserSchool, deactivateUserSchool, setMembershipsBlocked, getActiveUserSchoolRoles, getActiveUserSchools, getActiveSchoolPersonnel, getUserRolesInSchool, getActiveStaffUserIds, getSchoolMemberships, getUserMembershipStatuses } from './database'

export type ActivateUserSchoolDto = Awaited<ReturnType<typeof activateUserSchool>>
export type DeactivateUserSchoolDto = Awaited<ReturnType<typeof deactivateUserSchool>>
export type SetMembershipsBlockedDto = Awaited<ReturnType<typeof setMembershipsBlocked>>
export type GetActiveUserSchoolRolesDto = Awaited<ReturnType<typeof getActiveUserSchoolRoles>>
export type GetActiveUserSchoolsDto = Awaited<ReturnType<typeof getActiveUserSchools>>
export type GetActiveSchoolPersonnelDto = Awaited<ReturnType<typeof getActiveSchoolPersonnel>>
export type GetUserRolesInSchoolDto = Awaited<ReturnType<typeof getUserRolesInSchool>>
export type GetActiveStaffUserIdsDto = Awaited<ReturnType<typeof getActiveStaffUserIds>>
export type GetSchoolMembershipsDto = Awaited<ReturnType<typeof getSchoolMemberships>>
export type GetUserMembershipStatusesDto = Awaited<ReturnType<typeof getUserMembershipStatuses>>
