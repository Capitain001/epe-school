// Fiche élève en sections (Phase 3 / Lot 7) :
//   - Création (« Nouvel élève ») : formulaire à plat direct.
//   - Consultation / édition : en-tête fixe avec statut + HelpPopover et boutons à compteurs
//     (*Identité*, *Inscriptions*, *Famille*, *Pièces*, *Santé & dossier*).
import { useState, type FormEvent } from 'react'
import {
  Badge,
  buttonClass,
  ConfirmDialog,
  dangerLinkClass,
  Drawer,
  Field,
  FormError,
  HelpPopover,
  Icon,
  inputClass,
  LoadingList,
  selectClass,
  Spinner,
  toast,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { asIsoDate } from '../../lib/academicCalendar'
import { uploadStudentPhoto } from '../../lib/avatars'
import { countProvidedDocuments } from '../../lib/studentProfileView'
import {
  describeClassroomChoice,
  formatStudentName,
  SEX_LABEL,
  STUDENT_STATUS_LABEL,
  type StudentStatus,
} from '../../lib/studentsView'
import { dataOf, expectData, useActionRunner, useApiData, type DataOf } from '../../lib/useApiData'
import { STUDENT_HELP } from '../../content/studentHelp'
import { PhotoField } from './PhotoField'
import { StudentDocumentsSection } from './StudentDocumentsSection'
import { StudentEnrollmentSection } from './StudentEnrollmentSection'
import { StudentGuardiansSection } from './StudentGuardiansSection'
import { StudentSensitiveSection, type StudentProfileDetails } from './StudentSensitiveSection'

type Api = ReturnType<typeof createApi>
export type StudentDto = DataOf<Api['getStudentsAction']>[number]
export type ClassroomChoice = { id: string; name: string; enrolled: number; maxStudents: number | null }

type ProfileSection = 'identity' | 'enrollments' | 'family' | 'documents' | 'sensitive'

const emptyForm = {
  lastName: '',
  firstName: '',
  sex: '',
  dateOfBirth: '',
  birthPlace: '',
  status: 'ACTIVE' as StudentStatus,
  classroomId: '',
}

export function StudentDrawer({
  api,
  student,
  classrooms,
  hasYear,
  onClose,
  onChanged,
}: {
  api: Api
  student: StudentDto | null
  classrooms: ClassroomChoice[]
  hasYear: boolean
  onClose: () => void
  onChanged: () => void
}) {
  const writer = useActionRunner()
  const [section, setSection] = useState<ProfileSection>('identity')
  const [form, setForm] = useState(() =>
    student
      ? {
          lastName: student.lastName,
          firstName: student.firstName,
          sex: student.sex ?? '',
          dateOfBirth: student.dateOfBirth ? asIsoDate(student.dateOfBirth) : '',
          birthPlace: student.birthPlace ?? '',
          status: student.status as StudentStatus,
          classroomId: '',
        }
      : emptyForm,
  )
  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  // Chargements dédiés aux sections de la fiche (uniquement pour un dossier existant)
  const profileDetails = useApiData(
    async (): Promise<{ data: StudentProfileDetails | null } | { error: string }> =>
      student ? api.getStudentProfileDetailsAction(student.id) : { data: null },
    [api, student?.id],
  )
  const enrollmentsData = useApiData(
    () => (student ? api.getStudentEnrollmentsAction(student.id) : Promise.resolve({ data: [] })),
    [api, student?.id],
  )
  const guardiansData = useApiData(
    () => (student ? api.getGuardianStudentsAction(student.id) : Promise.resolve({ data: [] })),
    [api, student?.id],
  )

  const profile = dataOf(profileDetails.result)
  const enrollments = dataOf(enrollmentsData.result) ?? []
  const guardians = dataOf(guardiansData.result) ?? []
  const docCount = countProvidedDocuments(profile?.documentChecklist)

  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }))
  const identity = () => ({
    lastName: form.lastName,
    firstName: form.firstName,
    sex: (form.sex || null) as 'MALE' | 'FEMALE' | null,
    dateOfBirth: form.dateOfBirth || null,
    birthPlace: form.birthPlace.trim() || null,
  })

  async function submitIdentity(event: FormEvent) {
    event.preventDefault()
    const done = await writer.run(
      async () => {
        if (student) {
          expectData(
            await api.updateStudentAction({
              studentId: student.id,
              data: { ...identity(), status: form.status },
            }),
          )
        } else {
          const created = expectData(await api.createStudentAction(identity()))
          if (form.classroomId) {
            expectData(await api.createEnrollmentAction({ studentId: created.id, classroomId: form.classroomId }))
          }
          if (pendingPhoto) {
            await uploadStudentPhoto(created.id, pendingPhoto).catch(() =>
              toast('Élève admis, mais la photo n’a pas pu être envoyée. Ajoutez-la depuis sa fiche.'),
            )
          }
        }
      },
      student ? 'Identité mise à jour' : 'Élève admis',
    )
    if (done) {
      onChanged()
      if (!student) onClose()
    }
  }

  async function remove() {
    if (!student) return
    const done = await writer.run(
      async () => expectData(await api.removeStudentAction({ studentId: student.id })),
      'Dossier supprimé',
    )
    setConfirmDelete(false)
    if (done) {
      onChanged()
      onClose()
    }
  }

  function reloadAll() {
    onChanged()
    enrollmentsData.reload()
    profileDetails.reload()
    guardiansData.reload()
  }

  const sections: { id: ProfileSection; label: string; badge?: string }[] = [
    { id: 'identity', label: 'Identité' },
    { id: 'enrollments', label: 'Inscriptions', badge: String(enrollments.length) },
    { id: 'family', label: 'Famille', badge: String(guardians.length) },
    { id: 'documents', label: 'Pièces', badge: `${docCount.provided}/${docCount.total}` },
    { id: 'sensitive', label: 'Santé & dossier' },
  ]

  const subtitle = student ? (
    <span className="inline-flex items-center gap-2">
      <span className="tabular-nums">{student.matricule}</span>
      <Badge tone={student.status === 'ACTIVE' ? 'success' : 'warning'}>
        {STUDENT_STATUS_LABEL[student.status as StudentStatus]}
      </Badge>
      <HelpPopover entry={STUDENT_HELP['student.status']} label="Signification du statut de l’élève" />
    </span>
  ) : (
    'Le matricule est attribué automatiquement.'
  )

  return (
    <Drawer title={student ? formatStudentName(student) : 'Nouvel élève'} subtitle={subtitle} onClose={onClose}>
      {!student ? (
        <form onSubmit={submitIdentity} className="space-y-4">
          <PhotoField
            name={`${form.firstName} ${form.lastName}`.trim() || 'Nouvel élève'}
            pending={pendingPhoto}
            onPick={setPendingPhoto}
            onChanged={onChanged}
          />
          <div className="grid grid-cols-2 gap-4">
            <Field label="Nom">
              <input className={inputClass} value={form.lastName} onChange={(e) => set('lastName')(e.target.value)} required autoFocus />
            </Field>
            <Field label="Prénoms">
              <input className={inputClass} value={form.firstName} onChange={(e) => set('firstName')(e.target.value)} required />
            </Field>
            <Field label="Sexe">
              <select className={selectClass} value={form.sex} onChange={(e) => set('sex')(e.target.value)}>
                <option value="">Non renseigné</option>
                {Object.entries(SEX_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </Field>
            <Field label="Date de naissance">
              <input className={inputClass} type="date" value={form.dateOfBirth} onChange={(e) => set('dateOfBirth')(e.target.value)} />
            </Field>
          </div>
          <Field label="Lieu de naissance">
            <input className={inputClass} value={form.birthPlace} maxLength={120} onChange={(e) => set('birthPlace')(e.target.value)} />
          </Field>
          {hasYear && (
            <Field label="Classe de l’année en cours">
              <select className={selectClass} value={form.classroomId} onChange={(e) => set('classroomId')(e.target.value)}>
                <option value="">Sans classe pour l’instant</option>
                {classrooms.map((c) => {
                  const { label, full } = describeClassroomChoice(c)
                  return (
                    <option key={c.id} value={c.id} disabled={full}>
                      {label}
                    </option>
                  )
                })}
              </select>
            </Field>
          )}
          <FormError message={writer.error} />
          <button className={buttonClass} disabled={writer.busy}>
            {writer.busy ? <Spinner size={14} /> : <Icon name="plus" />}
            Admettre l’élève
          </button>
        </form>
      ) : (
        <div className="space-y-6">
          {/* Barre de navigation fixe par sections avec compteurs */}
          <div
            className="sticky top-0 z-10 -mx-1 flex flex-wrap items-center gap-1 border-b border-[var(--border)] bg-[var(--background)] px-1 pb-2.5 pt-0.5"
            role="tablist"
            aria-label="Sections de la fiche élève"
          >
            {sections.map((item) => {
              const active = section === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSection(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xs px-2.5 py-1.5 text-xs transition ${
                    active
                      ? 'bg-[var(--accent)] font-medium text-[var(--accent-foreground)]'
                      : 'text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className={`tabular-nums ${active ? 'opacity-90' : 'text-[var(--muted)]'}`}>
                      ({item.badge})
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {/* Section 1 : Identité */}
          {section === 'identity' && (
            <div className="space-y-6">
              <form onSubmit={submitIdentity} className="space-y-4">
                <PhotoField
                  studentId={student.id}
                  name={`${form.firstName} ${form.lastName}`.trim() || formatStudentName(student)}
                  path={student.avatarUrl}
                  pending={pendingPhoto}
                  onPick={setPendingPhoto}
                  onChanged={onChanged}
                />
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Nom">
                    <input className={inputClass} value={form.lastName} onChange={(e) => set('lastName')(e.target.value)} required />
                  </Field>
                  <Field label="Prénoms">
                    <input className={inputClass} value={form.firstName} onChange={(e) => set('firstName')(e.target.value)} required />
                  </Field>
                  <Field label="Sexe">
                    <select className={selectClass} value={form.sex} onChange={(e) => set('sex')(e.target.value)}>
                      <option value="">Non renseigné</option>
                      {Object.entries(SEX_LABEL).map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Date de naissance">
                    <input className={inputClass} type="date" value={form.dateOfBirth} onChange={(e) => set('dateOfBirth')(e.target.value)} />
                  </Field>
                </div>
                <Field label="Lieu de naissance">
                  <input className={inputClass} value={form.birthPlace} maxLength={120} onChange={(e) => set('birthPlace')(e.target.value)} />
                </Field>
                <Field label="Statut">
                  <select className={selectClass} value={form.status} onChange={(e) => set('status')(e.target.value)}>
                    {Object.entries(STUDENT_STATUS_LABEL).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </Field>
                <FormError message={confirmDelete ? null : writer.error} />
                <button className={buttonClass} disabled={writer.busy}>
                  {writer.busy ? <Spinner size={14} /> : <Icon name="check" />}
                  Enregistrer
                </button>
              </form>

              <section className="border-t border-[var(--border)] pt-5">
                <button type="button" className={dangerLinkClass} onClick={() => setConfirmDelete(true)} disabled={writer.busy}>
                  Supprimer ce dossier
                </button>
              </section>
            </div>
          )}

          {/* Section 2 : Inscriptions & historique */}
          {section === 'enrollments' && (
            <StudentEnrollmentSection
              api={api}
              studentId={student.id}
              studentLabel={formatStudentName(student)}
              enrollments={enrollments}
              classrooms={classrooms}
              hasYear={hasYear}
              onChanged={reloadAll}
            />
          )}

          {/* Section 3 : Famille & urgence */}
          {section === 'family' && (
            <StudentGuardiansSection
              api={api}
              studentId={student.id}
              onCountChanged={() => guardiansData.reload()}
            />
          )}

          {/* Section 4 : Pièces à fournir & fichiers joints */}
          {section === 'documents' && (
            profile ? (
              <StudentDocumentsSection
                api={api}
                studentId={student.id}
                checklist={profile.documentChecklist}
                onChecklistUpdated={() => profileDetails.reload()}
              />
            ) : (
              <LoadingList rows={4} />
            )
          )}

          {/* Section 5 : Provenance, santé & notes confidentielles */}
          {section === 'sensitive' && (
            profile ? (
              <StudentSensitiveSection
                api={api}
                studentId={student.id}
                profile={profile}
                onSaved={() => profileDetails.reload()}
              />
            ) : (
              <LoadingList rows={4} />
            )
          )}
        </div>
      )}

      {confirmDelete && student && (
        <ConfirmDialog
          title="Supprimer ce dossier ?"
          message={`Le dossier de ${formatStudentName(student)} (${student.matricule}) disparaît des listes. Le matricule n’est jamais réattribué.`}
          confirmLabel="Supprimer"
          busy={writer.busy}
          onConfirm={remove}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </Drawer>
  )
}
