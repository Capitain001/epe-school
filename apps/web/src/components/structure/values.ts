// Conversions formulaire (toujours des chaînes) → entrées des actions de structure.
export type Values = Record<string, string>

export const text = (value: string | undefined) => (value ?? '').trim()
/** Champ texte optionnel : vide → null (efface la valeur à la mise à jour). */
export const optText = (value: string | undefined) => text(value) || null
export const num = (value: string | undefined) => Number(value)
/** Nombre optionnel : vide → null. */
export const optNum = (value: string | undefined) => (text(value) === '' ? null : Number(value))
export const flag = (value: string | undefined) => value === 'true'

/** Date UTC → valeur d'un <input type="date"> (YYYY-MM-DD). */
export const toDateInput = (date: Date) => date.toISOString().slice(0, 10)
export const formatDate = (date: Date) => date.toLocaleDateString('fr-FR', { timeZone: 'UTC' })
