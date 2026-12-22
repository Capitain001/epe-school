// Section « Dossier complémentaire, santé et notes confidentielles » (Lot 7).
// La santé et les notes confidentielles ne sont affichées et éditables que selon les droits
// renvoyés par le serveur (`DOCUMENT_MEDICAL` et `DISCIPLINE`).
import { useEffect, useState, type FormEvent } from 'react'
import {
  Badge,
  buttonClass,
  Field,
  FormError,
  FullScreenInfoDialogButton,
  Icon,
  inputClass,
  selectClass,
  Spinner,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { BLOOD_GROUP_OPTIONS, type BloodGroupOption } from '../../lib/studentProfileView'
import { expectData, useActionRunner, type DataOf } from '../../lib/useApiData'
import { STUDENT_HELP } from '../../content/studentHelp'

type Api = ReturnType<typeof createApi>
export type StudentProfileDetails = DataOf<Api['getStudentProfileDetailsAction']>

export function StudentSensitiveSection({
  api,
  studentId,
  profile,
  onSaved,
}: {
  api: Api
  studentId: string
  profile: StudentProfileDetails
  onSaved: () => void
}) {
  const writer = useActionRunner()
  const { permissions } = profile

  const [nationalId, setNationalId] = useState(profile.nationalId ?? '')
  const [previousSchoolName, setPreviousSchoolName] = useState(profile.previousSchoolName ?? '')
  const [previousLevel, setPreviousLevel] = useState(profile.previousLevel ?? '')
  const [previousAverage, setPreviousAverage] = useState(
    profile.previousAverage !== null ? String(profile.previousAverage) : '',
  )
  const [bloodGroup, setBloodGroup] = useState(profile.medicalInfo?.bloodGroup ?? '')
  const [allergies, setAllergies] = useState(profile.medicalInfo?.allergies ?? '')
  const [chronicConditions, setChronicConditions] = useState(profile.medicalInfo?.chronicConditions ?? '')
  const [emergencyNote, setEmergencyNote] = useState(profile.medicalInfo?.emergencyNote ?? '')
  const [confidentialNotes, setConfidentialNotes] = useState(profile.confidentialNotes ?? '')

  useEffect(() => {
    setNationalId(profile.nationalId ?? '')
    setPreviousSchoolName(profile.previousSchoolName ?? '')
    setPreviousLevel(profile.previousLevel ?? '')
    setPreviousAverage(profile.previousAverage !== null ? String(profile.previousAverage) : '')
    setBloodGroup(profile.medicalInfo?.bloodGroup ?? '')
    setAllergies(profile.medicalInfo?.allergies ?? '')
    setChronicConditions(profile.medicalInfo?.chronicConditions ?? '')
    setEmergencyNote(profile.medicalInfo?.emergencyNote ?? '')
    setConfidentialNotes(profile.confidentialNotes ?? '')
  }, [profile])

  async function submit(event: FormEvent) {
    event.preventDefault()
    const parsedAvg = previousAverage.trim() ? Number(previousAverage.replace(',', '.')) : null
    const done = await writer.run(async () => {
      expectData(
        await api.upsertStudentProfileDetailsAction({
          studentId,
          nationalId: nationalId.trim() || null,
          previousSchoolName: previousSchoolName.trim() || null,
          previousLevel: previousLevel.trim() || null,
          previousAverage: parsedAvg !== null && Number.isFinite(parsedAvg) ? parsedAvg : null,
          ...(permissions.canEditMedical
            ? {
                medicalInfo: {
                  bloodGroup: (bloodGroup || null) as BloodGroupOption | null,
                  allergies: allergies.trim() || null,
                  chronicConditions: chronicConditions.trim() || null,
                  emergencyNote: emergencyNote.trim() || null,
                },
              }
            : {}),
          ...(permissions.canEditConfidentialNotes
            ? { confidentialNotes: confidentialNotes.trim() || null }
            : {}),
        }),
      )
    }, 'Dossier complémentaire enregistré')
    if (done) onSaved()
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold">Provenance et identifiant</h3>
          <FullScreenInfoDialogButton
            entry={STUDENT_HELP['student.privacy']}
            label="Qui voit la santé et les notes confidentielles ?"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Identifiant national">
          <input
            className={inputClass}
            value={nationalId}
            maxLength={60}
            onChange={(e) => setNationalId(e.target.value)}
            placeholder="Facultatif (unique)"
          />
        </Field>
        <Field label="Dernière moyenne">
          <input
            className={inputClass}
            type="number"
            step="0.01"
            min="0"
            max="100"
            value={previousAverage}
            onChange={(e) => setPreviousAverage(e.target.value)}
          />
        </Field>
        <Field label="École de provenance">
          <input
            className={inputClass}
            value={previousSchoolName}
            maxLength={160}
            onChange={(e) => setPreviousSchoolName(e.target.value)}
          />
        </Field>
        <Field label="Dernier niveau suivi">
          <input
            className={inputClass}
            value={previousLevel}
            maxLength={80}
            onChange={(e) => setPreviousLevel(e.target.value)}
          />
        </Field>
      </div>

      {permissions.canReadMedical && (
        <section className="space-y-3 border-t border-[var(--border)] pt-5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-semibold">Santé</h4>
            <Badge tone="warning">Accès médical restreint</Badge>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Groupe sanguin">
              <select
                className={selectClass}
                value={bloodGroup}
                disabled={!permissions.canEditMedical || writer.busy}
                onChange={(e) => setBloodGroup(e.target.value)}
              >
                <option value="">Non renseigné</option>
                {BLOOD_GROUP_OPTIONS.map((group) => (
                  <option key={group} value={group}>{group}</option>
                ))}
              </select>
            </Field>
            <Field label="Allergies">
              <input
                className={inputClass}
                value={allergies}
                maxLength={300}
                disabled={!permissions.canEditMedical || writer.busy}
                onChange={(e) => setAllergies(e.target.value)}
              />
            </Field>
          </div>
          <Field label="Antécédents / traitement en cours">
            <input
              className={inputClass}
              value={chronicConditions}
              maxLength={500}
              disabled={!permissions.canEditMedical || writer.busy}
              onChange={(e) => setChronicConditions(e.target.value)}
            />
          </Field>
          <Field label="Consigne médicale d’urgence">
            <input
              className={inputClass}
              value={emergencyNote}
              maxLength={500}
              disabled={!permissions.canEditMedical || writer.busy}
              onChange={(e) => setEmergencyNote(e.target.value)}
            />
          </Field>
        </section>
      )}

      {permissions.canReadConfidentialNotes && (
        <section className="space-y-3 border-t border-[var(--border)] pt-5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-semibold">Notes confidentielles</h4>
            <Badge tone="warning">Établissement uniquement</Badge>
          </div>
          <textarea
            className="min-h-24 w-full rounded-xs border border-[var(--border)] bg-[var(--background)] p-3 text-sm outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:opacity-60"
            value={confidentialNotes}
            maxLength={2000}
            disabled={!permissions.canEditConfidentialNotes || writer.busy}
            onChange={(e) => setConfidentialNotes(e.target.value)}
            placeholder="Suivi interne, observations confidentielles…"
          />
        </section>
      )}

      <FormError message={writer.error} />

      <button type="submit" className={buttonClass} disabled={writer.busy}>
        {writer.busy ? <Spinner size={14} /> : <Icon name="check" />}
        Enregistrer
      </button>
    </form>
  )
}
