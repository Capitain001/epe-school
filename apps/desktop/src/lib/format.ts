const date = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
const exact = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeStyle: 'medium' })

/** « 15/12/2026 08:30 » */
export const formatDateTime = (iso: string) => `${date.format(new Date(iso))} ${time.format(new Date(iso))}`

/** « mardi 15 décembre 2026 à 08:30:12 » : l'heure exacte, pour les détails. */
export const formatExact = (iso: string) => exact.format(new Date(iso))
