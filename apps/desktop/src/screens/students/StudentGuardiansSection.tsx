import { useState, type FormEvent } from 'react'
import {
  Badge,
  buttonClass,
  dangerLinkClass,
  Field,
  FormError,
  Icon,
  inputClass,
  linkButtonClass,
  secondaryButtonClass,
  selectClass,
  Spinner,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { GUARDIAN_RELATIONSHIP_LABEL, type GuardianRelationship } from '../../lib/peopleLot2'
import { dataOf, expectData, useActionRunner, useApiData } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>

const emptyGuardian = {
  lastName: '',
  firstName: '',
  occupation: '',
  relationship: 'FATHER' as GuardianRelationship,
  isPrimary: false,
  isFinancialResponsible: false,
  canPickUp: true,
  hasLegalCustody: true,
}

/** Tuteurs d'un élève et leurs 3 droits distincts (payeur, sortie, garde légale). */
export function StudentGuardiansSection({ api, studentId }: { api: Api; studentId: string }) {
  const links = useApiData(() => api.getGuardianStudentsAction(studentId), [api, studentId])
  const writer = useActionRunner()
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState(emptyGuardian)

  const rows = dataOf(links.result) ?? []

  async function submit(event: FormEvent) {
    event.preventDefault()
    const done = await writer.run(async () => {
      expectData(
        await api.createGuardianAction({
          firstName: form.firstName,
          lastName: form.lastName,
          occupation: form.occupation.trim() || null,
          studentId,
          relationship: form.relationship,
          isPrimary: form.isPrimary,
          isFinancialResponsible: form.isFinancialResponsible,
          canPickUp: form.canPickUp,
          hasLegalCustody: form.hasLegalCustody,
        }),
      )
    }, 'Tuteur ajouté')
    if (done) {
      setForm(emptyGuardian)
      setAdding(false)
      links.reload()
    }
  }

  async function toggleRight(
    guardianStudentId: string,
    field: 'isPrimary' | 'isFinancialResponsible' | 'canPickUp' | 'hasLegalCustody',
    value: boolean,
  ) {
    const done = await writer.run(
      async () => expectData(await api.updateGuardianStudentAction({ guardianStudentId, data: { [field]: value } })),
      'Droits mis à jour',
    )
    if (done) links.reload()
  }

  async function unlink(guardianStudentId: string) {
    const done = await writer.run(
      async () => expectData(await api.deleteGuardianStudentAction({ guardianStudentId })),
      'Tuteur retiré',
    )
    if (done) links.reload()
  }

  return (
    <section className="space-y-3 border-t border-[var(--border)] pt-6">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          Tuteurs {links.result && <Badge>{rows.length}</Badge>}
        </h3>
        {!adding && (
          <button type="button" className={linkButtonClass} onClick={() => setAdding(true)}>
            + Ajouter un tuteur
          </button>
        )}
      </div>

      {rows.length === 0 && !adding && (
        <p className="text-sm text-[var(--muted)]">Aucun tuteur rattaché à cet élève.</p>
      )}

      {rows.length > 0 && (
        <ul className="divide-y divide-[var(--border)] text-sm">
          {rows.map((link) => (
            <li key={link.id} className="space-y-2 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-medium">
                    {[link.guardian.user.lastName, link.guardian.user.firstName].filter(Boolean).join(' ')}
                  </span>
                  <span className="ml-2 text-xs text-[var(--muted)]">
                    {GUARDIAN_RELATIONSHIP_LABEL[link.relationship as GuardianRelationship]}
                    {link.guardian.occupation ? ` · ${link.guardian.occupation}` : ''}
                  </span>
                </div>
                <button
                  type="button"
                  className={dangerLinkClass}
                  disabled={writer.busy}
                  onClick={() => unlink(link.id)}
                >
                  Retirer
                </button>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={link.isPrimary}
                    disabled={writer.busy}
                    onChange={(e) => toggleRight(link.id, 'isPrimary', e.target.checked)}
                  />
                  Principal
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={link.isFinancialResponsible}
                    disabled={writer.busy}
                    onChange={(e) => toggleRight(link.id, 'isFinancialResponsible', e.target.checked)}
                  />
                  Payeur
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={link.canPickUp}
                    disabled={writer.busy}
                    onChange={(e) => toggleRight(link.id, 'canPickUp', e.target.checked)}
                  />
                  Autorisé sortie
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={link.hasLegalCustody}
                    disabled={writer.busy}
                    onChange={(e) => toggleRight(link.id, 'hasLegalCustody', e.target.checked)}
                  />
                  Garde légale
                </label>
              </div>
            </li>
          ))}
        </ul>
      )}

      {adding && (
        <form onSubmit={submit} className="space-y-3 border-t border-[var(--border)] pt-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nom">
              <input
                className={inputClass}
                value={form.lastName}
                onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
                required
              />
            </Field>
            <Field label="Prénoms">
              <input
                className={inputClass}
                value={form.firstName}
                onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                required
              />
            </Field>
            <Field label="Lien">
              <select
                className={selectClass}
                value={form.relationship}
                onChange={(e) => setForm((f) => ({ ...f, relationship: e.target.value as GuardianRelationship }))}
              >
                {Object.entries(GUARDIAN_RELATIONSHIP_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </Field>
            <Field label="Profession">
              <input
                className={inputClass}
                value={form.occupation}
                onChange={(e) => setForm((f) => ({ ...f, occupation: e.target.value }))}
              />
            </Field>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={form.isPrimary}
                onChange={(e) => setForm((f) => ({ ...f, isPrimary: e.target.checked }))}
              />
              Contact principal
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={form.isFinancialResponsible}
                onChange={(e) => setForm((f) => ({ ...f, isFinancialResponsible: e.target.checked }))}
              />
              Responsable financier
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={form.canPickUp}
                onChange={(e) => setForm((f) => ({ ...f, canPickUp: e.target.checked }))}
              />
              Autorisé sortie
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={form.hasLegalCustody}
                onChange={(e) => setForm((f) => ({ ...f, hasLegalCustody: e.target.checked }))}
              />
              Garde légale
            </label>
          </div>
          <div className="flex items-center gap-2">
            <button className={buttonClass} disabled={writer.busy}>
              {writer.busy ? <Spinner size={14} /> : <Icon name="plus" />}
              Ajouter
            </button>
            <button
              type="button"
              className={secondaryButtonClass}
              disabled={writer.busy}
              onClick={() => { setAdding(false); setForm(emptyGuardian) }}
            >
              Annuler
            </button>
          </div>
        </form>
      )}

      <FormError message={writer.error} />
    </section>
  )
}
