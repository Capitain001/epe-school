import { useState, type FormEvent } from 'react'
import {
  Badge,
  Banner,
  buttonClass,
  dangerLinkClass,
  EmptyState,
  Field,
  FormError,
  Icon,
  inputClass,
  linkButtonClass,
  LoadingList,
  OfflineNotice,
  ReusableDialog,
  RowMenu,
  secondaryButtonClass,
  selectClass,
  Spinner,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { formatIsoDate } from '../../lib/academicCalendar'
import {
  APPLICANT_STATUS_LABEL,
  APPLICANT_STATUS_TONE,
  type ApplicantStatus,
} from '../../lib/peopleLot2'
import { describeClassroomChoice, SEX_LABEL } from '../../lib/studentsView'
import { dataOf, expectData, useActionRunner, useApiData } from '../../lib/useApiData'
import type { ClassroomChoice } from './StudentDrawer'
import { DocumentAttachmentsPanel } from '../documents/DocumentAttachmentsPanel'


type Api = ReturnType<typeof createApi>

const emptyApplicant = {
  gradeLevelId: '',
  lastName: '',
  firstName: '',
  sex: '',
  dateOfBirth: '',
  guardianName: '',
  guardianPhone: '',
}

export function ApplicantsTab({
  api,
  academicYearId,
  classrooms,
  onAdmitted,
}: {
  api: Api
  academicYearId: string | null
  classrooms: ClassroomChoice[]
  onAdmitted: () => void
}) {
  const applicants = useApiData(() => api.getApplicantsAction(academicYearId ?? undefined), [api, academicYearId])
  const levels = useApiData(() => api.getGradeLevelsAction(), [api])
  const writer = useActionRunner()

  const [statusFilter, setStatusFilter] = useState<'ALL' | ApplicantStatus>('ALL')
  const [createOpen, setCreateOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [attaching, setAttaching] = useState<{ id: string; name: string } | null>(null)
  const [form, setForm] = useState(emptyApplicant)
  const [admitTarget, setAdmitTarget] = useState<{ id: string; name: string } | null>(null)
  const [admitForm, setAdmitForm] = useState({ classroomId: '', isRepeater: false, decisionNote: '' })
  const [admittedBanner, setAdmittedBanner] = useState<{ name: string; matricule: string; fees: number } | null>(null)

  const rows = dataOf(applicants.result)
  const levelRows = dataOf(levels.result) ?? []

  if (applicants.offline) return <OfflineNotice onRetry={applicants.reload} />
  if (!rows) return <LoadingList rows={5} />

  const visible = statusFilter === 'ALL' ? rows : rows.filter((r) => r.status === statusFilter)

  async function submitCreate(event: FormEvent) {
    event.preventDefault()
    if (!academicYearId) return
    const data = {
      gradeLevelId: form.gradeLevelId,
      firstName: form.firstName,
      lastName: form.lastName,
      sex: (form.sex || null) as 'MALE' | 'FEMALE' | null,
      dateOfBirth: form.dateOfBirth || null,
      guardianName: form.guardianName.trim() || null,
      guardianPhone: form.guardianPhone.trim() || null,
    }
    const done = await writer.run(async () => {
      expectData(
        editingId
          ? await api.updateApplicantAction({ applicantId: editingId, data })
          : await api.createApplicantAction({ academicYearId, ...data }),
      )
    }, editingId ? 'Candidature modifiée' : 'Candidature enregistrée')
    if (done) {
      setForm(emptyApplicant)
      setCreateOpen(false)
      applicants.reload()
    }
  }

  async function changeStatus(applicantId: string, status: 'WAITLISTED' | 'REJECTED' | 'WITHDRAWN') {
    const done = await writer.run(
      async () => expectData(await api.updateApplicantStatusAction({ applicantId, data: { status } })),
      `Statut : ${APPLICANT_STATUS_LABEL[status]}`,
    )
    if (done) applicants.reload()
  }

  async function submitAdmit(event: FormEvent) {
    event.preventDefault()
    if (!admitTarget || !admitForm.classroomId) return
    const targetName = admitTarget.name
    let admittedInfo: { matricule: string; fees: number } | null = null
    const done = await writer.run(async () => {
      const res = expectData(
        await api.admitApplicantAction({
          applicantId: admitTarget.id,
          classroomId: admitForm.classroomId,
          isRepeater: admitForm.isRepeater,
          decisionNote: admitForm.decisionNote.trim() || null,
        }),
      )
      admittedInfo = { matricule: res.matricule, fees: res.feesCreatedCount }
    }, 'Candidat admis')
    if (done) {
      if (admittedInfo) setAdmittedBanner({ name: targetName, ...(admittedInfo as { matricule: string; fees: number }) })
      setAdmitTarget(null)
      setAdmitForm({ classroomId: '', isRepeater: false, decisionNote: '' })
      applicants.reload()
      onAdmitted()
    }
  }

  function openEdit(a: NonNullable<typeof rows>[number]) {
    setEditingId(a.id)
    setForm({
      gradeLevelId: a.gradeLevelId,
      lastName: a.lastName,
      firstName: a.firstName,
      sex: a.sex ?? '',
      dateOfBirth: a.dateOfBirth ? new Date(a.dateOfBirth).toISOString().slice(0, 10) : '',
      guardianName: a.guardianName ?? '',
      guardianPhone: a.guardianPhone ?? '',
    })
    setCreateOpen(true)
  }

  function openAdmit(applicantId: string, name: string) {
    setAdmitTarget({ id: applicantId, name })
    setAdmitForm({ classroomId: classrooms[0]?.id ?? '', isRepeater: false, decisionNote: '' })
  }
  return (
    <div className="space-y-5">
      {admittedBanner && (
        <Banner tone="success">
          <span className="font-medium">{admittedBanner.name}</span> a été admis — matricule{' '}
          <span className="font-mono font-medium">{admittedBanner.matricule}</span>
          {admittedBanner.fees > 0 ? ` (${admittedBanner.fees} frais attribué${admittedBanner.fees > 1 ? 's' : ''})` : ''}.
        </Banner>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <select
          className={`${selectClass} !h-8 !w-44`}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ApplicantStatus)}
          aria-label="Statut candidature"
        >
          <option value="ALL">Tous les statuts</option>
          {Object.entries(APPLICANT_STATUS_LABEL).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <div className="flex-1" />
        <button
          type="button"
          className={buttonClass}
          disabled={!academicYearId || levelRows.length === 0}
          onClick={() => {
            setEditingId(null)
            setForm({ ...emptyApplicant, gradeLevelId: levelRows[0]?.id ?? '' })
            setCreateOpen(true)
          }}
        >
          <Icon name="plus" />
          Nouvelle candidature
        </button>
      </div>

      {!createOpen && !admitTarget && <FormError message={writer.error} />}

      {visible.length === 0 ? (
        <EmptyState
          icon="graduation"
          title="Aucune candidature"
          hint="Enregistrez une candidature avant admission : lors de l’admission, l’élève, le matricule, l’inscription et les frais sont créés ensemble."
        />
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[var(--muted)]">
              <th className="py-2 font-normal">Candidat</th>
              <th className="font-normal">Niveau</th>
              <th className="font-normal">Tuteur</th>
              <th className="font-normal">Statut</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {visible.map((a) => {
              const name = `${a.lastName.toUpperCase()} ${a.firstName}`
              const canDecide = a.status === 'APPLIED' || a.status === 'WAITLISTED'
              return (
                <tr key={a.id} className="border-t border-[var(--border)]">
                  <td className="py-2">
                    <span className="block font-medium">{name}</span>
                    {a.dateOfBirth && (
                      <span className="block text-xs text-[var(--muted)]">{formatIsoDate(a.dateOfBirth)}</span>
                    )}
                  </td>
                  <td>{a.gradeLevel.name}</td>
                  <td className="text-[var(--muted)]">
                    {[a.guardianName, a.guardianPhone].filter(Boolean).join(' · ') || '—'}
                  </td>
                  <td>
                    <Badge tone={APPLICANT_STATUS_TONE[a.status as ApplicantStatus]}>
                      {APPLICANT_STATUS_LABEL[a.status as ApplicantStatus]}
                    </Badge>
                  </td>
                  <td className="text-right">
                    <span className="inline-flex items-center gap-3">
                      <button type="button" className={linkButtonClass} onClick={() => setAttaching({ id: a.id, name })}>
                        Pièces
                      </button>
                      {canDecide && (
                        <>
                          <button type="button" className={linkButtonClass} disabled={writer.busy || classrooms.length === 0} onClick={() => openAdmit(a.id, name)}>
                            Admettre
                          </button>
                          <RowMenu
                            label={`Actions pour ${name}`}
                            items={[
                              { label: 'Modifier', disabled: writer.busy, onSelect: () => openEdit(a) },
                              ...(a.status === 'APPLIED' ? [{ label: 'Mettre en attente', disabled: writer.busy, onSelect: () => changeStatus(a.id, 'WAITLISTED') }] : []),
                              { label: 'Refuser', danger: true, disabled: writer.busy, onSelect: () => changeStatus(a.id, 'REJECTED') },
                            ]}
                          />
                        </>
                      )}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      <ReusableDialog
        open={!!attaching}
        title={attaching ? `Pièces · ${attaching.name}` : 'Pièces'}
        onClose={() => setAttaching(null)}
      >
        <div className="mx-auto max-w-2xl pt-6">
          {attaching && <DocumentAttachmentsPanel api={api} resourceType="APPLICANT" resourceId={attaching.id} types={['PROFILE', 'GENERAL']} />}
        </div>
      </ReusableDialog>

      <ReusableDialog
        open={createOpen}
        title={editingId ? 'Modifier la candidature' : 'Nouvelle candidature'}
        onClose={() => !writer.busy && setCreateOpen(false)}
        closeDisabled={writer.busy}
      >
        <form onSubmit={submitCreate} className="mx-auto max-w-2xl space-y-5 pt-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom">
              <input className={inputClass} value={form.lastName} onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))} required />
            </Field>
            <Field label="Prénoms">
              <input className={inputClass} value={form.firstName} onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))} required />
            </Field>
            <Field label="Niveau demandé">
              <select className={selectClass} value={form.gradeLevelId} onChange={(e) => setForm((f) => ({ ...f, gradeLevelId: e.target.value }))} required>
                <option value="" />
                {levelRows.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </Field>
            <Field label="Sexe">
              <select className={selectClass} value={form.sex} onChange={(e) => setForm((f) => ({ ...f, sex: e.target.value }))}>
                <option value="">Non renseigné</option>
                {Object.entries(SEX_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Field>
            <Field label="Date de naissance">
              <input className={inputClass} type="date" value={form.dateOfBirth} onChange={(e) => setForm((f) => ({ ...f, dateOfBirth: e.target.value }))} />
            </Field>
            <Field label="Tuteur (nom)">
              <input className={inputClass} value={form.guardianName} onChange={(e) => setForm((f) => ({ ...f, guardianName: e.target.value }))} />
            </Field>
          </div>
          <Field label="Téléphone tuteur">
            <input className={inputClass} value={form.guardianPhone} onChange={(e) => setForm((f) => ({ ...f, guardianPhone: e.target.value }))} />
          </Field>
          <FormError message={writer.error} />
          <div className="flex items-center gap-3">
            <button className={buttonClass} disabled={writer.busy}>
              {writer.busy ? <Spinner size={14} /> : <Icon name={editingId ? 'check' : 'plus'} />}
              Enregistrer
            </button>
            <button type="button" className={secondaryButtonClass} onClick={() => setCreateOpen(false)} disabled={writer.busy}>
              Annuler
            </button>
          </div>
        </form>
      </ReusableDialog>

      <ReusableDialog
        open={!!admitTarget}
        title={admitTarget ? `Admettre ${admitTarget.name}` : 'Admettre'}
        onClose={() => !writer.busy && setAdmitTarget(null)}
        closeDisabled={writer.busy}
      >
        <form onSubmit={submitAdmit} className="mx-auto max-w-xl space-y-5 pt-6">
          <p className="text-sm text-[var(--muted)]">
            Crée en une opération le dossier élève (avec matricule), son inscription dans la classe et les frais scolaires applicables.
          </p>
          <Field label="Classe d’affectation">
            <select
              className={selectClass}
              value={admitForm.classroomId}
              onChange={(e) => setAdmitForm((f) => ({ ...f, classroomId: e.target.value }))}
              required
            >
              <option value="">Choisir une classe</option>
              {classrooms.map((c) => {
                const { label, full } = describeClassroomChoice(c)
                return <option key={c.id} value={c.id} disabled={full}>{label}</option>
              })}
            </select>
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={admitForm.isRepeater}
              onChange={(e) => setAdmitForm((f) => ({ ...f, isRepeater: e.target.checked }))}
            />
            Élève redoublant
          </label>
          <Field label="Note de décision">
            <input
              className={inputClass}
              value={admitForm.decisionNote}
              onChange={(e) => setAdmitForm((f) => ({ ...f, decisionNote: e.target.value }))}
            />
          </Field>
          <FormError message={writer.error} />
          <div className="flex items-center gap-3">
            <button className={buttonClass} disabled={writer.busy || !admitForm.classroomId}>
              {writer.busy ? <Spinner size={14} /> : <Icon name="check" />}
              Confirmer l’admission
            </button>
            <button type="button" className={secondaryButtonClass} onClick={() => setAdmitTarget(null)} disabled={writer.busy}>
              Annuler
            </button>
          </div>
        </form>
      </ReusableDialog>
    </div>
  )
}
