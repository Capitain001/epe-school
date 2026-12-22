// Section « Famille & contacts » de la fiche élève (Lot 7) :
// téléphone (`Contact`), 4 droits distincts, « vit avec » et contact d'urgence (ordre 1..5).
import { useState, type FormEvent } from 'react'
import {
  Badge,
  Banner,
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
import { hasEmergencyContact, sortGuardiansForDisplay } from '../../lib/studentProfileView'
import { dataOf, expectData, useActionRunner, useApiData } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>

const emptyGuardian = {
  lastName: '',
  firstName: '',
  phone: '',
  occupation: '',
  relationship: 'FATHER' as GuardianRelationship,
  isPrimary: false,
  isFinancialResponsible: false,
  canPickUp: true,
  hasLegalCustody: true,
  livesWith: false,
  emergencyOrder: '',
}

export function StudentGuardiansSection({
  api,
  studentId,
  onCountChanged,
}: {
  api: Api
  studentId: string
  onCountChanged?: () => void
}) {
  const links = useApiData(() => api.getGuardianStudentsAction(studentId), [api, studentId])
  const writer = useActionRunner()
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState(emptyGuardian)
  const [editingPhoneId, setEditingPhoneId] = useState<string | null>(null)
  const [phoneDraft, setPhoneDraft] = useState('')

  const rawRows = dataOf(links.result) ?? []
  const rows = sortGuardiansForDisplay(rawRows)
  const missingEmergency = rows.length > 0 && !hasEmergencyContact(rows)

  function refresh() {
    links.reload()
    onCountChanged?.()
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const order = form.emergencyOrder ? Number(form.emergencyOrder) : null
    const done = await writer.run(async () => {
      expectData(
        await api.createGuardianAction({
          firstName: form.firstName,
          lastName: form.lastName,
          phone: form.phone.trim() || null,
          occupation: form.occupation.trim() || null,
          studentId,
          relationship: form.relationship,
          isPrimary: form.isPrimary,
          isFinancialResponsible: form.isFinancialResponsible,
          canPickUp: form.canPickUp,
          hasLegalCustody: form.hasLegalCustody,
          livesWith: form.livesWith,
          emergencyOrder: order,
        }),
      )
    }, 'Tuteur ajouté')
    if (done) {
      setForm(emptyGuardian)
      setAdding(false)
      refresh()
    }
  }

  async function toggleRight(
    guardianStudentId: string,
    field: 'isPrimary' | 'isFinancialResponsible' | 'canPickUp' | 'hasLegalCustody' | 'livesWith',
    value: boolean,
  ) {
    const done = await writer.run(
      async () => expectData(await api.updateGuardianStudentAction({ guardianStudentId, data: { [field]: value } })),
      'Droits mis à jour',
    )
    if (done) refresh()
  }

  async function updateEmergencyOrder(guardianStudentId: string, raw: string) {
    const emergencyOrder = raw ? Number(raw) : null
    const done = await writer.run(
      async () => expectData(await api.updateGuardianStudentAction({ guardianStudentId, data: { emergencyOrder } })),
      'Contact d’urgence mis à jour',
    )
    if (done) refresh()
  }

  async function savePhone(guardianId: string) {
    const done = await writer.run(
      async () =>
        expectData(
          await api.updateGuardianAction({
            guardianId,
            data: { phone: phoneDraft.trim() || null },
          }),
        ),
      'Téléphone mis à jour',
    )
    if (done) {
      setEditingPhoneId(null)
      refresh()
    }
  }

  async function unlink(guardianStudentId: string) {
    const done = await writer.run(
      async () => expectData(await api.deleteGuardianStudentAction({ guardianStudentId })),
      'Tuteur retiré',
    )
    if (done) refresh()
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          Famille et contacts {links.result && <Badge>{rows.length}</Badge>}
        </h3>
        {!adding && (
          <button type="button" className={linkButtonClass} onClick={() => setAdding(true)}>
            + Ajouter un tuteur
          </button>
        )}
      </div>

      {missingEmergency && (
        <Banner tone="warning">
          Aucun contact d’urgence désigné. Recommandé en cas d’incident (non bloquant).
        </Banner>
      )}

      {rows.length === 0 && !adding && (
        <p className="text-sm text-[var(--muted)]">Aucun tuteur rattaché à cet élève.</p>
      )}

      {rows.length > 0 && (
        <ul className="divide-y divide-[var(--border)] rounded-xs border border-[var(--border)] text-sm">
          {rows.map((link) => {
            const isEditingPhone = editingPhoneId === link.guardian.id
            return (
              <li key={link.id} className="space-y-2.5 px-3.5 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-medium">
                        {[link.guardian.user.lastName, link.guardian.user.firstName].filter(Boolean).join(' ')}
                      </span>
                      <span className="text-xs text-[var(--muted)]">
                        {GUARDIAN_RELATIONSHIP_LABEL[link.relationship as GuardianRelationship]}
                        {link.guardian.occupation ? ` · ${link.guardian.occupation}` : ''}
                      </span>
                      {link.emergencyOrder !== null && (
                        <Badge tone="danger">Urgence #{link.emergencyOrder}</Badge>
                      )}
                      {link.livesWith && <Badge tone="accent">Vit avec</Badge>}
                    </div>

                    {isEditingPhone ? (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          className={`${inputClass} !h-7 max-w-44 text-xs`}
                          value={phoneDraft}
                          onChange={(e) => setPhoneDraft(e.target.value)}
                          placeholder="Téléphone"
                          autoFocus
                        />
                        <button
                          type="button"
                          className={`${secondaryButtonClass} !h-7 px-2.5 text-xs`}
                          disabled={writer.busy}
                          onClick={() => savePhone(link.guardian.id)}
                        >
                          OK
                        </button>
                        <button
                          type="button"
                          className={linkButtonClass}
                          onClick={() => setEditingPhoneId(null)}
                        >
                          Annuler
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                        <span className="tabular-nums">
                          {link.guardian.phone ? link.guardian.phone : 'Téléphone non renseigné'}
                        </span>
                        <button
                          type="button"
                          className={linkButtonClass}
                          onClick={() => {
                            setEditingPhoneId(link.guardian.id)
                            setPhoneDraft(link.guardian.phone ?? '')
                          }}
                        >
                          Modifier
                        </button>
                      </div>
                    )}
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

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--muted)]">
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
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={link.livesWith}
                      disabled={writer.busy}
                      onChange={(e) => toggleRight(link.id, 'livesWith', e.target.checked)}
                    />
                    Vit avec
                  </label>
                  <label className="flex items-center gap-1.5">
                    <span>Urgence</span>
                    <select
                      className={`${selectClass} !h-6 !w-20 px-1.5 text-xs`}
                      aria-label="Ordre de contact d’urgence"
                      value={link.emergencyOrder ?? ''}
                      disabled={writer.busy}
                      onChange={(e) => updateEmergencyOrder(link.id, e.target.value)}
                    >
                      <option value="">Non</option>
                      <option value="1">#1</option>
                      <option value="2">#2</option>
                      <option value="3">#3</option>
                      <option value="4">#4</option>
                      <option value="5">#5</option>
                    </select>
                  </label>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {adding && (
        <form onSubmit={submit} className="space-y-3 border-t border-[var(--border)] pt-4">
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
            <Field label="Téléphone">
              <input
                className={inputClass}
                value={form.phone}
                maxLength={30}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="Ex. 90 11 22 33"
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
            <Field label="Contact d’urgence">
              <select
                className={selectClass}
                value={form.emergencyOrder}
                onChange={(e) => setForm((f) => ({ ...f, emergencyOrder: e.target.value }))}
              >
                <option value="">Non</option>
                <option value="1">Urgence #1</option>
                <option value="2">Urgence #2</option>
                <option value="3">Urgence #3</option>
              </select>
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
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={form.livesWith}
                onChange={(e) => setForm((f) => ({ ...f, livesWith: e.target.checked }))}
              />
              Vit avec l’élève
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
              onClick={() => {
                setAdding(false)
                setForm(emptyGuardian)
              }}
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
