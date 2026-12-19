import { useState } from 'react'
import {
  Badge,
  Banner,
  buttonClass,
  EmptyState,
  Field,
  FormError,
  Icon,
  LoadingList,
  OfflineNotice,
  secondaryButtonClass,
  selectClass,
  Spinner,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { dataOf, expectData, useActionRunner, useApiData, type DataOf } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>
type PromotionResult = DataOf<Api['promoteClassroomAction']>

/** Assistant plat en 3 étapes de réinscription en lot d'une classe vers l'année cible (Lot 4.2.a). */
export function PromotionTab({ api }: { api: Api }) {
  const years = useApiData(() => api.getAcademicYearsAction(), [api])
  const yearRows = dataOf(years.result) ?? []
  const currentYear = yearRows.find((y) => y.isCurrent) ?? yearRows[0] ?? null

  const [sourceYearId, setSourceYearId] = useState('')
  const [targetYearId, setTargetYearId] = useState('')
  const effectiveSourceYearId = sourceYearId || currentYear?.id || ''

  const sourceClasses = useApiData(
    () => (effectiveSourceYearId ? api.getClassroomsAction(effectiveSourceYearId) : Promise.resolve({ data: [] })),
    [api, effectiveSourceYearId],
  )
  const targetClasses = useApiData(
    () => (targetYearId ? api.getClassroomsAction(targetYearId) : Promise.resolve({ data: [] })),
    [api, targetYearId],
  )

  const [sourceClassroomId, setSourceClassroomId] = useState('')
  const [promotedClassroomId, setPromotedClassroomId] = useState('')
  const [repeatClassroomId, setRepeatClassroomId] = useState('')
  const [preview, setPreview] = useState<PromotionResult | null>(null)
  const [committed, setCommitted] = useState<PromotionResult | null>(null)
  const writer = useActionRunner()

  if (years.offline) return <OfflineNotice onRetry={years.reload} />
  if (!years.result && years.loading) return <LoadingList rows={4} />

  const sourceClassRows = dataOf(sourceClasses.result) ?? []
  const targetClassRows = dataOf(targetClasses.result) ?? []
  const selectedSource = sourceClassRows.find((c) => c.id === sourceClassroomId) ?? null
  const repeatCandidates = selectedSource
    ? targetClassRows.filter((c) => c.gradeLevelId === selectedSource.gradeLevelId)
    : targetClassRows

  async function runPreview() {
    if (!sourceClassroomId || !targetYearId) return
    setCommitted(null)
    let res: PromotionResult | null = null
    const ok = await writer.run(async () => {
      res = expectData(
        await api.promoteClassroomAction({
          sourceClassroomId,
          targetAcademicYearId: targetYearId,
          promotedClassroomId: promotedClassroomId || null,
          repeatClassroomId: repeatClassroomId || null,
          dryRun: true,
        }),
      )
    }, 'Aperçu calculé')
    if (ok && res) setPreview(res)
  }

  async function runCommit() {
    if (!sourceClassroomId || !targetYearId) return
    let res: PromotionResult | null = null
    const ok = await writer.run(async () => {
      res = expectData(
        await api.promoteClassroomAction({
          sourceClassroomId,
          targetAcademicYearId: targetYearId,
          promotedClassroomId: promotedClassroomId || null,
          repeatClassroomId: repeatClassroomId || null,
          dryRun: false,
        }),
      )
    }, 'Réinscription en lot exécutée')
    if (ok && res) {
      setCommitted(res)
      setPreview(null)
    }
  }

  if (yearRows.length < 2) {
    return (
      <EmptyState
        title="Deux années scolaires requises"
        hint="Créez d’abord l’année scolaire cible et ses classes pour lancer la réinscription en lot."
      />
    )
  }

  return (
    <div className="space-y-6">
      <Banner tone="info">
        Assistant de réinscription en lot (idempotent : un élève déjà inscrit sur l’année cible est ignoré).
        Hors périmètre : le report automatique des soldes impayés de l’année précédente n’est pas effectué.
      </Banner>

      {/* Étape 1 : Choix source / cible & mapping */}
      <section className="space-y-4 border-b border-[var(--border)] pb-6">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
          1. Sélection de la classe source et de la correspondance cible
        </h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Année source">
            <select
              className={selectClass}
              value={effectiveSourceYearId}
              onChange={(e) => {
                setSourceYearId(e.target.value)
                setSourceClassroomId('')
                setPreview(null)
              }}
            >
              {yearRows.map((y) => (
                <option key={y.id} value={y.id}>{y.name}{y.isCurrent ? ' (en cours)' : ''}</option>
              ))}
            </select>
          </Field>
          <Field label="Année cible">
            <select
              className={selectClass}
              value={targetYearId}
              onChange={(e) => {
                setTargetYearId(e.target.value)
                setPromotedClassroomId('')
                setRepeatClassroomId('')
                setPreview(null)
              }}
            >
              <option value="">Choisir l’année cible…</option>
              {yearRows
                .filter((y) => y.id !== effectiveSourceYearId)
                .map((y) => (
                  <option key={y.id} value={y.id}>{y.name}</option>
                ))}
            </select>
          </Field>
          <Field label="Classe source">
            <select
              className={selectClass}
              value={sourceClassroomId}
              onChange={(e) => {
                setSourceClassroomId(e.target.value)
                setRepeatClassroomId('')
                setPreview(null)
              }}
            >
              <option value="">Choisir une classe…</option>
              {sourceClassRows.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Classe cible pour les admis (PROMOTED)">
            <select
              className={selectClass}
              value={promotedClassroomId}
              onChange={(e) => { setPromotedClassroomId(e.target.value); setPreview(null) }}
              disabled={!targetYearId}
            >
              <option value="">Aucune / non configurée</option>
              {targetClassRows.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Classe cible pour les redoublants (REPEAT, même niveau)">
            <select
              className={selectClass}
              value={repeatClassroomId}
              onChange={(e) => { setRepeatClassroomId(e.target.value); setPreview(null) }}
              disabled={!targetYearId}
            >
              <option value="">Aucune / non configurée</option>
              {repeatCandidates.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
        </div>

        <FormError message={writer.error} />

        <button
          type="button"
          className={secondaryButtonClass}
          disabled={writer.busy || !sourceClassroomId || !targetYearId}
          onClick={runPreview}
        >
          {writer.busy ? <Spinner size={14} /> : <Icon name="search" />}
          2. Calculer l’aperçu (dry-run)
        </button>
      </section>

      {/* Étape 2 : Aperçu du plan */}
      {preview && (
        <section className="space-y-4 border-b border-[var(--border)] pb-6">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
            2. Aperçu du plan — {preview.sourceClassroomName} → {preview.targetAcademicYearName}
          </h3>
          <div className="grid gap-3 border-y border-[var(--border)] py-3 text-xs sm:grid-cols-5">
            <div><span className="text-[var(--muted)]">À réinscrire :</span> <strong className="font-mono">{preview.plan.counts.toCreate}</strong></div>
            <div><span className="text-[var(--muted)]">Exclus (clôture) :</span> <strong className="font-mono">{preview.plan.counts.toCloseOnly}</strong></div>
            <div><span className="text-[var(--muted)]">Déjà inscrits :</span> <strong className="font-mono">{preview.plan.counts.skippedAlreadyEnrolled}</strong></div>
            <div><span className="text-[var(--muted)]">Décision requise :</span> <strong className="font-mono">{preview.plan.counts.missingDecision}</strong></div>
            <div><span className="text-[var(--muted)]">Erreurs mapping :</span> <strong className="font-mono">{preview.plan.counts.errors}</strong></div>
          </div>

          {preview.plan.missingDecision.length > 0 && (
            <div className="space-y-1 text-xs">
              <Badge tone="warning">Décision manquante ({preview.plan.missingDecision.length}) — ignorés jusqu’à saisie en conseil</Badge>
              <p className="text-[var(--muted)]">
                {preview.plan.missingDecision.map((m) => `${m.matricule} ${m.studentName}`).join(' · ')}
              </p>
            </div>
          )}

          {preview.plan.errors.length > 0 && (
            <Banner tone="danger">
              {preview.plan.errors.length} élève(s) sans classe cible : renseignez la classe cible correspondante avant de confirmer.
            </Banner>
          )}

          <button
            type="button"
            className={buttonClass}
            disabled={
              writer.busy ||
              preview.plan.errors.length > 0 ||
              (preview.plan.counts.toCreate === 0 && preview.plan.counts.toCloseOnly === 0)
            }
            onClick={runCommit}
          >
            {writer.busy ? <Spinner size={14} /> : <Icon name="check" />}
            3. Confirmer la réinscription ({preview.plan.counts.toCreate} inscription(s))
          </button>
        </section>
      )}

      {/* Étape 3 : Résultat */}
      {committed && (
        <Banner tone="success">
          Réinscription terminée pour {committed.sourceClassroomName} :{' '}
          <strong>{committed.createdEnrollmentsCount}</strong> inscription(s) créée(s),{' '}
          <strong>{committed.closedEnrollmentsCount}</strong> clôturée(s),{' '}
          <strong>{committed.createdFeesCount}</strong> frais généré(s).
        </Banner>
      )}
    </div>
  )
}
