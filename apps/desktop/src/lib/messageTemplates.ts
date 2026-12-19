// Modèles de relance et communication copiables côté client (Lot 4.3).
// Registre de variables compatible T4 : {nom_eleve}, {classe}, {montant_du}, {echeance}, {ecole}, {frais}.

export type MessageTemplateId = 'OVERDUE_REMINDER' | 'ABSENCE_NOTICE' | 'DISCIPLINE_CONVOCATION'

export interface MessageTemplate {
  id: MessageTemplateId
  label: string
  body: string
}

export const MESSAGE_TEMPLATES: readonly MessageTemplate[] = [
  {
    id: 'OVERDUE_REMINDER',
    label: 'Relance impayé',
    body: 'Bonjour, nous vous rappelons qu’un solde de {montant_du} reste dû pour {nom_eleve} ({classe}) au titre de « {frais} » (échéance du {echeance}). Merci de régulariser à la comptabilité. — {ecole}',
  },
  {
    id: 'ABSENCE_NOTICE',
    label: 'Absence non justifiée',
    body: 'Bonjour, {nom_eleve} ({classe}) a été signalé(e) absent(e) le {echeance}. Merci de bien vouloir transmettre un justificatif à la vie scolaire. — {ecole}',
  },
  {
    id: 'DISCIPLINE_CONVOCATION',
    label: 'Convocation discipline',
    body: 'Bonjour, les parents/tuteurs de {nom_eleve} ({classe}) sont priés de se présenter à la direction concernant un fait disciplinaire. — {ecole}',
  },
]

/** Remplace les variables `{cle}` dans un modèle ; les variables absentes deviennent « — ». */
export function renderMessageTemplate(
  template: string,
  variables: Record<string, string | number | null | undefined>,
): string {
  return template.replace(/\{([a-z0-9_]+)\}/gi, (_match, key: string) => {
    const val = variables[key]
    if (val === null || val === undefined || String(val).trim() === '') return '—'
    return String(val)
  })
}

export function getMessageTemplateById(id: MessageTemplateId): MessageTemplate {
  return MESSAGE_TEMPLATES.find((t) => t.id === id) ?? MESSAGE_TEMPLATES[0]!
}
