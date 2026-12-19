import { describe, expect, test } from 'bun:test'
import { getMessageTemplateById, renderMessageTemplate } from './messageTemplates'

describe('messageTemplates (Lot 4.3)', () => {
  test('remplace les variables présentes et substitue « — » aux variables manquantes', () => {
    const tpl = getMessageTemplateById('OVERDUE_REMINDER')
    const rendered = renderMessageTemplate(tpl.body, {
      nom_eleve: 'MENSAH Kofi',
      classe: '6e A',
      montant_du: '45 000 XOF',
      frais: 'Scolarité',
      echeance: '2026-12-01',
      ecole: 'Collège Démo',
    })
    expect(rendered).toContain('MENSAH Kofi (6e A)')
    expect(rendered).toContain('45 000 XOF')
    expect(rendered).toContain('Collège Démo')
    expect(rendered).not.toContain('{')

    const missing = renderMessageTemplate('Élève {nom_eleve} — {montant_du}', { nom_eleve: 'Ama' })
    expect(missing).toBe('Élève Ama — —')
  })
})
