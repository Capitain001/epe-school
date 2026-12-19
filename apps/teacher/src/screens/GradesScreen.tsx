import { useState, type FormEvent } from 'react'
import { Link } from '@tanstack/react-router'
import type { ApiFetch, LocalEvaluationType, LocalGradeStatus } from '@epe/local-db'
import {
  Badge,
  Banner,
  buttonClass,
  EmptyState,
  Field,
  FormError,
  Icon,
  inputClass,
  linkButtonClass,
  Page,
  secondaryButtonClass,
  selectClass,
} from '@epe/ui'
import { useGradesSheet } from '../lib/useGradesSheet'

type Props = { userId: string; schoolId: string; apiFetch: ApiFetch; onLogout: () => void }

const EVAL_TYPE_LABELS: Record<LocalEvaluationType, string> = {
  INTERROGATION: 'Interrogation',
  DEVOIR: 'Devoir',
  COMPOSITION: 'Composition',
  EXAMEN_BLANC: 'Examen blanc',
}

const GRADE_STATUS_LABELS: Record<LocalGradeStatus, string> = {
  GRADED: 'Noté',
  ABSENT: 'Absent',
  EXCUSED: 'Dispensé',
  NOT_GRADED: 'Non noté',
}

export function GradesScreen({ userId, schoolId, apiFetch, onLogout }: Props) {
  const sheet = useGradesSheet({ userId, schoolId, apiFetch })
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({
    termId: '',
    type: 'DEVOIR' as LocalEvaluationType,
    title: '',
    maxScore: '20',
    coefficient: '1',
    heldAt: new Date().toISOString().slice(0, 10),
  })
  const [draftScores, setDraftScores] = useState<Record<string, string>>({})

  const { pending, syncedAt, error: syncError } = sheet.sync
  const openTerms = sheet.terms.filter((t) => !t.isClosed)

  async function handleCreateEvaluation(event: FormEvent) {
    event.preventDefault()
    const termId = form.termId || openTerms[0]?.id
    if (!termId) return
    const ok = await sheet.createEvaluation({
      termId,
      type: form.type,
      title: form.title.trim() || null,
      maxScore: Number(form.maxScore),
      coefficient: Number(form.coefficient),
      heldAt: form.heldAt ? new Date(`${form.heldAt}T12:00:00.000Z`).toISOString() : null,
    })
    if (ok) {
      setShowCreate(false)
      setForm((f) => ({ ...f, title: '' }))
    }
  }

  return (
    <Page
      title="Notes"
      actions={
        <div className="flex items-center gap-4">
          <Link to="/" className={linkButtonClass}>Appel</Link>
          <button className={linkButtonClass} onClick={onLogout}>Se déconnecter</button>
        </div>
      }
    >
      <div className="-mt-3 mb-6 flex flex-wrap items-center justify-between gap-3 text-sm">
        <span className="text-[var(--muted)]">Saisie hors ligne · concurrence optimiste</span>
        <div className="flex items-center gap-3">
          {syncError ? (
            <Badge tone="danger">Synchronisation impossible</Badge>
          ) : pending > 0 ? (
            <Badge tone="warning">{pending} en attente d’envoi</Badge>
          ) : syncedAt ? (
            <Badge tone="success">
              Synchronisé à {syncedAt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
            </Badge>
          ) : (
            <Badge>Pas encore synchronisé</Badge>
          )}
          <button className={`${linkButtonClass} inline-flex items-center gap-1.5`} onClick={sheet.synchronize}>
            <Icon name="refresh" size={14} />
            Synchroniser
          </button>
        </div>
      </div>

      <FormError message={sheet.error} />

      {sheet.classSubjects.length === 0 ? (
        <EmptyState
          title="Aucune classe affectée"
          hint="Synchronisez en ligne pour charger vos classes et matières."
        />
      ) : (
        <div className="space-y-6">
          {/* Sélection classe × matière + bouton création d'évaluation */}
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border)] pb-4">
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Classe & matière">
                <select
                  className={selectClass}
                  value={sheet.selectedPair ? `${sheet.selectedPair.classroomId}:${sheet.selectedPair.subjectId}` : ''}
                  onChange={(e) => sheet.selectPair(e.target.value)}
                >
                  {sheet.classSubjects.map((cs) => (
                    <option key={`${cs.classroomId}:${cs.subjectId}`} value={`${cs.classroomId}:${cs.subjectId}`}>
                      {cs.classroomName} · {cs.subjectName}
                    </option>
                  ))}
                </select>
              </Field>

              {sheet.evaluations.length > 0 && (
                <Field label="Évaluation">
                  <select
                    className={selectClass}
                    value={sheet.selectedEval?.id ?? ''}
                    onChange={(e) => {
                      sheet.selectEval(e.target.value)
                      setDraftScores({})
                    }}
                  >
                    {sheet.evaluations.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {EVAL_TYPE_LABELS[ev.type]} {ev.title ? `— ${ev.title}` : ''} (/{ev.maxScore}, coef {ev.coefficient})
                        {ev.isOfflineCreated ? ' [à synchroniser]' : ''}
                        {ev.isLocked ? ' [verrouillée]' : ''}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
            </div>

            <button
              type="button"
              className={secondaryButtonClass}
              onClick={() => setShowCreate((v) => !v)}
              disabled={openTerms.length === 0}
            >
              <Icon name="plus" size={14} />
              Nouvelle évaluation
            </button>
          </div>

          {/* Formulaire création hors ligne (D8 / D8b / D11b) */}
          {showCreate && (
            <form onSubmit={handleCreateEvaluation} className="space-y-4 border-b border-[var(--border)] pb-6">
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Trimestre">
                  <select
                    className={selectClass}
                    value={form.termId || openTerms[0]?.id || ''}
                    onChange={(e) => setForm((f) => ({ ...f, termId: e.target.value }))}
                    required
                  >
                    {openTerms.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Type">
                  <select
                    className={selectClass}
                    value={form.type}
                    onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as LocalEvaluationType }))}
                  >
                    {Object.entries(EVAL_TYPE_LABELS).map(([k, l]) => (
                      <option key={k} value={k}>{l}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Titre (optionnel)">
                  <input
                    className={inputClass}
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    placeholder="Ex. Devoir n°1"
                  />
                </Field>
                <Field label="Barème (max 100)">
                  <input
                    className={inputClass}
                    type="number"
                    min={1}
                    max={100}
                    step={0.5}
                    value={form.maxScore}
                    onChange={(e) => setForm((f) => ({ ...f, maxScore: e.target.value }))}
                    required
                  />
                </Field>
                <Field label="Coefficient (max 10)">
                  <input
                    className={inputClass}
                    type="number"
                    min={0.5}
                    max={10}
                    step={0.5}
                    value={form.coefficient}
                    onChange={(e) => setForm((f) => ({ ...f, coefficient: e.target.value }))}
                    required
                  />
                </Field>
                <Field label="Date">
                  <input
                    className={inputClass}
                    type="date"
                    value={form.heldAt}
                    onChange={(e) => setForm((f) => ({ ...f, heldAt: e.target.value }))}
                  />
                </Field>
              </div>
              <div className="flex gap-2">
                <button className={buttonClass}>Créer l’évaluation</button>
                <button type="button" className={secondaryButtonClass} onClick={() => setShowCreate(false)}>
                  Annuler
                </button>
              </div>
            </form>
          )}

          {/* Bandeau état évaluation sélectionnée */}
          {sheet.selectedEval && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge>{sheet.selectedEval.termName}</Badge>
                <Badge>/{sheet.selectedEval.maxScore}</Badge>
                <Badge>Coef {sheet.selectedEval.coefficient}</Badge>
                {sheet.selectedEval.isOfflineCreated === 1 && (
                  <Badge tone="warning">Créée hors ligne — à synchroniser</Badge>
                )}
                {sheet.selectedEval.isLocked === 1 && <Badge tone="danger">Verrouillée</Badge>}
                {sheet.selectedEval.rejectedReason && (
                  <Banner tone="danger">Rejetée : {sheet.selectedEval.rejectedReason}</Banner>
                )}
              </div>

              {sheet.rows.length === 0 ? (
                <EmptyState title="Aucun élève actif dans cette classe" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                        <th className="py-2 pr-3 font-medium">Matricule</th>
                        <th className="py-2 pr-3 font-medium">Élève</th>
                        <th className="py-2 pr-3 font-medium">Statut</th>
                        <th className="py-2 pr-3 font-medium">Note (/{sheet.selectedEval.maxScore})</th>
                        <th className="py-2 font-medium">Synchro</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sheet.rows.map((row) => {
                        const locked = sheet.selectedEval?.isLocked === 1
                        const currentStatus: LocalGradeStatus = row.status ?? 'GRADED'
                        const rawVal = draftScores[row.enrollmentId] ?? (row.score === null ? '' : String(row.score))
                        return (
                          <tr key={row.enrollmentId} className="border-b border-[var(--border)]">
                            <td className="py-2 pr-3 font-mono text-[var(--muted)]">{row.matricule}</td>
                            <td className="py-2 pr-3 font-medium">
                              {row.lastName.toUpperCase()} {row.firstName}
                            </td>
                            <td className="py-2 pr-3">
                              <select
                                className={`${selectClass} h-8 text-xs`}
                                value={currentStatus}
                                disabled={locked}
                                onChange={(e) => {
                                  const nextStatus = e.target.value as LocalGradeStatus
                                  if (nextStatus !== 'GRADED') {
                                    setDraftScores((d) => ({ ...d, [row.enrollmentId]: '' }))
                                    sheet.saveGrade({ enrollmentId: row.enrollmentId, status: nextStatus, score: null })
                                  }
                                }}
                              >
                                {Object.entries(GRADE_STATUS_LABELS).map(([k, l]) => (
                                  <option key={k} value={k}>{l}</option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2 pr-3">
                              <input
                                className={`${inputClass} h-8 w-24 font-mono text-xs`}
                                type="number"
                                min={0}
                                max={sheet.selectedEval?.maxScore ?? 20}
                                step={0.25}
                                disabled={locked || currentStatus !== 'GRADED'}
                                value={rawVal}
                                onChange={(e) =>
                                  setDraftScores((d) => ({ ...d, [row.enrollmentId]: e.target.value }))
                                }
                                onBlur={() => {
                                  if (locked || currentStatus !== 'GRADED' || rawVal.trim() === '') return
                                  const num = Number(rawVal)
                                  if (Number.isFinite(num) && num !== row.score) {
                                    sheet.saveGrade({
                                      enrollmentId: row.enrollmentId,
                                      status: 'GRADED',
                                      score: num,
                                    })
                                  }
                                }}
                              />
                            </td>
                            <td className="py-2">
                              {row.rejectedReason ? (
                                <div className="flex flex-wrap items-center gap-2">
                                  <Badge tone="danger">{row.rejectedReason}</Badge>
                                  <button
                                    type="button"
                                    className={linkButtonClass}
                                    onClick={() => sheet.acceptServerValue(row.enrollmentId)}
                                  >
                                    Reprendre serveur
                                  </button>
                                </div>
                              ) : row.pending === 1 ? (
                                <Badge tone="warning">En attente</Badge>
                              ) : row.status ? (
                                <Badge tone="success">Synchronisé</Badge>
                              ) : (
                                <span className="text-[var(--muted)]">—</span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Page>
  )
}
