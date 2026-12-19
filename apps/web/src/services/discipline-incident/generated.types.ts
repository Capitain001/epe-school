// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types discipline-incident
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createDisciplineIncident, removeDisciplineIncident, getDisciplineIncidents, isDisciplineIncidentActive } from './database'

export type CreateDisciplineIncidentDto = Awaited<ReturnType<typeof createDisciplineIncident>>
export type RemoveDisciplineIncidentDto = Awaited<ReturnType<typeof removeDisciplineIncident>>
export type GetDisciplineIncidentsDto = Awaited<ReturnType<typeof getDisciplineIncidents>>
export type IsDisciplineIncidentActiveDto = Awaited<ReturnType<typeof isDisciplineIncidentActive>>
