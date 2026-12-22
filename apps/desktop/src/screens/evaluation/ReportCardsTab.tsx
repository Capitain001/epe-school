import { useState, type FormEvent } from 'react'
import {
  Badge,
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
  secondaryButtonClass,
  selectClass,
  Spinner,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { formatIsoDate } from '../../lib/academicCalendar'
import { openClassroomReportCardsBatchPdf, openReportCardPdf } from '../../lib/pdfFiles'
import {
  COUNCIL_DISTINCTION_LABEL,
  REPORT_CARD_STATUS_LABEL,
  REPORT_CARD_STATUS_TONE,
  type ReportCardSnapshotV1,
  type ReportCardStatus,
} from '../../lib/evaluationLot5'
import { dataOf, expectData, useActionRunner, useApiData, type DataOf } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>
type ReportCardRow = DataOf<Api['getReportCardsAction']>[number]

/** Publication, consultation du snapshot figé et révocation des bulletins (`ReportCard`). */
export function ReportCardsTab({
  api,
  academicYearId,
  classrooms,
}: {
  api: Api
  academicYearId: string | null
  classrooms: { id: string; name: string }[]
}) {
  const terms = useApiData(
    () => (academicYearId ? api.getTermsAction(academicYearId) : Promise.resolve(null)),
    [api, academicYearId],
  )
  const termRows = dataOf(terms.result) ?? []

  const [classroomId, setClassroomId] = useState('')
  const [termId, setTermId] = useState('')
  const enrollments = useApiData(
    () => (classroomId ? api.getEnrollmentsAction(classroomId) : Promise.resolve(null)),
    [api, classroomId],
  )
  const reportCards = useApiData(
    () =>
      api.getReportCardsAction({
        ...(classroomId ? { classroomId } : {}),
        ...(termId === 'ANNUAL' ? { termId: null } : termId ? { termId } : {}),
      }),
    [api, classroomId, termId],
  )
  const writer = useActionRunner()

  const [selectedEnrollmentId, setSelectedEnrollmentId] = useState('')
  const [absentAsZero, setAbsentAsZero] = useState(false)
  const [viewing, setViewing] = useState<ReportCardRow | null>(null)
  const [revoking, setRevoking] = useState<ReportCardRow | null>(null)
  const [revokeReason, setRevokeReason] = useState('')

  const activeEnrollments = (dataOf(enrollments.result) ?? []).filter((e) => !e.leftAt)
  const rows = dataOf(reportCards.result)

  if (reportCards.offline) return <OfflineNotice onRetry={reportCards.reload} />
  if (!rows) return <LoadingList rows={4} />

  const publishedCount = rows.filter((r) => r.status === 'PUBLISHED').length
  const selectedClassroomName = classrooms.find((c) => c.id === classroomId)?.name ?? 'classe'

  async function openSinglePdf(rc: ReportCardRow) {
    await writer.run(async () => {
      await openReportCardPdf(rc.id, `bulletin-${rc.enrollment.student.matricule}-v${rc.version}.pdf`)
    })
  }

  async function openBatchPdf() {
    if (!classroomId) return
    const resolvedTermId = termId === 'ANNUAL' || !termId ? null : termId
    await writer.run(async () => {
      await openClassroomReportCardsBatchPdf(classroomId, resolvedTermId, `bulletins-${selectedClassroomName}.pdf`)
    })
  }

  async function publish(event: FormEvent) {
    event.preventDefault()
    if (!selectedEnrollmentId) return
    const done = await writer.run(async () => {
      expectData(
        await api.publishReportCardAction({
          enrollmentId: selectedEnrollmentId,
          termId: termId === 'ANNUAL' || !termId ? null : termId,
          absentAsZero,
        }),
      )
    }, 'Bulletin publié')
    if (done) reportCards.reload()
  }

  async function confirmRevoke(event: FormEvent) {
    event.preventDefault()
    if (!revoking) return
    const done = await writer.run(async () => {
      expectData(
        await api.revokeReportCardAction({
          reportCardId: revoking.id,
          data: { revokeReason },
        }),
      )
    }, 'Bulletin révoqué')
    if (done) {
      setRevoking(null)
      setRevokeReason('')
      reportCards.reload()
    }
  }

  const snapshot = viewing ? (viewing.data as unknown as ReportCardSnapshotV1) : null

  return (
    <div className="space-y-8">
      <form onSubmit={publish} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Classe">
            <select
              className={selectClass}
              value={classroomId}
              onChange={(e) => {
                setClassroomId(e.target.value)
                setSelectedEnrollmentId('')
              }}
            >
              <option value="">Toutes les classes</option>
              {classrooms.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Période">
            <select className={selectClass} value={termId} onChange={(e) => setTermId(e.target.value)}>
              <option value="">Toutes / Annuel</option>
              <option value="ANNUAL">Bulletin annuel</option>
              {termRows.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
          <Field label="Élève à publier">
            <select
              className={selectClass}
              value={selectedEnrollmentId}
              onChange={(e) => setSelectedEnrollmentId(e.target.value)}
              disabled={!classroomId}
            >
              <option value="">{classroomId ? 'Choisir un élève…' : 'Choisissez d’abord une classe'}</option>
              {activeEnrollments.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.student.lastName.toUpperCase()} {e.student.firstName} ({e.student.matricule})
                </option>
              ))}
            </select>
          </Field>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={absentAsZero} onChange={(e) => setAbsentAsZero(e.target.checked)} />
          Compter les absences non excusées (ABSENT) comme 0 dans la moyenne
        </label>

        {!revoking && <FormError message={writer.error} />}

        <div className="flex flex-wrap items-center gap-2">
          <button className={buttonClass} disabled={writer.busy || !selectedEnrollmentId}>
            {writer.busy ? <Spinner size={14} /> : <Icon name="check" />}
            Publier le bulletin
          </button>
          {classroomId && publishedCount > 0 && (
            <button
              type="button"
              className={secondaryButtonClass}
              disabled={writer.busy}
              onClick={openBatchPdf}
            >
              Imprimer la classe (PDF · {publishedCount})
            </button>
          )}
        </div>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          icon="book"
          title="Aucun bulletin publié"
          hint="Clôturez d’abord le conseil de classe de la période, puis sélectionnez une classe et un élève ci-dessus."
        />
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[var(--muted)]">
              <th className="py-2 font-normal">Élève</th>
              <th className="font-normal">Classe · Période</th>
              <th className="font-normal">Version</th>
              <th className="font-normal">Statut</th>
              <th className="font-normal">Date</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((rc) => (
              <tr key={rc.id} className="border-t border-[var(--border)]">
                <td className="py-2">
                  <span className="font-medium">
                    {[rc.enrollment.student.user.lastName?.toUpperCase(), rc.enrollment.student.user.firstName].filter(Boolean).join(' ')}
                  </span>
                  <span className="ml-2 text-xs text-[var(--muted)]">{rc.enrollment.student.matricule}</span>
                </td>
                <td>{rc.enrollment.classroom.name} · {rc.term ? rc.term.name : 'Annuel'}</td>
                <td className="tabular-nums text-[var(--muted)]">v{rc.version}</td>
                <td>
                  <Badge tone={REPORT_CARD_STATUS_TONE[rc.status as ReportCardStatus]}>
                    {REPORT_CARD_STATUS_LABEL[rc.status as ReportCardStatus]}
                  </Badge>
                </td>
                <td className="tabular-nums text-[var(--muted)]">
                  {rc.publishedAt ? formatIsoDate(rc.publishedAt) : formatIsoDate(rc.createdAt)}
                </td>
                <td className="text-right">
                  <span className="inline-flex items-center gap-3">
                    <button type="button" className={linkButtonClass} onClick={() => setViewing(rc)}>
                      Consulter
                    </button>
                    <button
                      type="button"
                      className={linkButtonClass}
                      disabled={writer.busy}
                      onClick={() => openSinglePdf(rc)}
                    >
                      PDF
                    </button>
                    {rc.status === 'PUBLISHED' && (
                      <button
                        type="button"
                        className={dangerLinkClass}
                        disabled={writer.busy}
                        onClick={() => { setRevoking(rc); setRevokeReason('') }}
                      >
                        Révoquer
                      </button>
                    )}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <ReusableDialog
        open={!!viewing && !!snapshot}
        title={snapshot ? `Bulletin v${viewing?.version} — ${snapshot.student.lastName ?? ''} ${snapshot.student.firstName ?? ''}` : 'Bulletin'}
        onClose={() => setViewing(null)}
      >
        {snapshot && viewing && (
          <div className="mx-auto max-w-3xl space-y-6 pt-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
              <div>
                <p className="font-medium">{snapshot.classroom.name} ({snapshot.classroom.gradeLevel})</p>
                <p className="text-xs text-[var(--muted)]">
                  Matricule {snapshot.student.matricule} · {viewing.term ? viewing.term.name : 'Bulletin annuel'} · Barème /{snapshot.scale.maxScore}
                </p>
              </div>
              <div className="flex items-center gap-3 text-right">
                <div>
                  <p className="text-lg font-semibold tabular-nums">
                    {snapshot.generalAverage !== null ? `${snapshot.generalAverage} / ${snapshot.scale.maxScore}` : '—'}
                  </p>
                  {snapshot.honor && <Badge tone="success">{snapshot.honor}</Badge>}
                </div>
                <button
                  type="button"
                  className={secondaryButtonClass}
                  disabled={writer.busy}
                  onClick={() => openSinglePdf(viewing)}
                >
                  Ouvrir le PDF
                </button>
              </div>
            </div>

            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[var(--muted)]">
                  <th className="py-2 font-normal">Matière</th>
                  <th className="w-20 font-normal">Coeff</th>
                  <th className="w-28 font-normal">Moyenne</th>
                  <th className="font-normal">Appréciation</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.subjects.map((sub) => (
                  <tr key={sub.subjectId} className="border-t border-[var(--border)]">
                    <td className="py-2 font-medium">{sub.subjectName}</td>
                    <td className="tabular-nums text-[var(--muted)]">×{sub.coefficient}</td>
                    <td className="tabular-nums font-medium">
                      {sub.average !== null ? `${sub.average} / ${snapshot.scale.maxScore}` : '—'}
                    </td>
                    <td className="text-[var(--muted)]">{sub.appreciation ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {snapshot.councilDecision && (
              <div className="space-y-1 border-t border-[var(--border)] pt-4">
                <p className="font-semibold">Décision du conseil</p>
                {snapshot.councilDecision.distinction && (
                  <p>{COUNCIL_DISTINCTION_LABEL[snapshot.councilDecision.distinction]}</p>
                )}
                {snapshot.councilDecision.appreciation && (
                  <p className="text-[var(--muted)]">{snapshot.councilDecision.appreciation}</p>
                )}
              </div>
            )}

            {viewing.revokeReason && (
              <p className="border-t border-[var(--border)] pt-3 text-[var(--danger)]">
                Révoqué : {viewing.revokeReason}
              </p>
            )}
          </div>
        )}
      </ReusableDialog>

      <ReusableDialog
        open={!!revoking}
        title="Révoquer ce bulletin"
        onClose={() => !writer.busy && setRevoking(null)}
        closeDisabled={writer.busy}
      >
        <form onSubmit={confirmRevoke} className="mx-auto max-w-xl space-y-5 pt-6">
          <p className="text-sm text-[var(--muted)]">
            Le snapshot existant reste conservé dans l’historique avec le statut Révoqué ; vous pourrez ensuite publier une version v{(revoking?.version ?? 1) + 1}.
          </p>
          <Field label="Motif de révocation">
            <input
              className={inputClass}
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              minLength={3}
              required
            />
          </Field>
          <FormError message={writer.error} />
          <div className="flex items-center gap-3">
            <button className={buttonClass} disabled={writer.busy || revokeReason.trim().length < 3}>
              {writer.busy ? <Spinner size={14} /> : <Icon name="check" />}
              Confirmer la révocation
            </button>
            <button type="button" className={secondaryButtonClass} onClick={() => setRevoking(null)} disabled={writer.busy}>
              Annuler
            </button>
          </div>
        </form>
      </ReusableDialog>
    </div>
  )
}
