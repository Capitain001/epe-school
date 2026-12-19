'use client'

import type { PlanCode, PlanSummary } from '@/client/auth/authRequests'

export const FALLBACK_PLANS: PlanSummary[] = [
  {
    code: 'STARTER',
    name: 'Starter',
    priceMonthly: 0,
    features: { maxStudents: 100, modules: ['academic', 'attendance', 'evaluation'] },
  },
  {
    code: 'STANDARD',
    name: 'Standard',
    priceMonthly: 25000,
    features: { maxStudents: 500, modules: ['academic', 'attendance', 'evaluation', 'finance'] },
  },
  {
    code: 'PREMIUM',
    name: 'Premium',
    priceMonthly: 60000,
    features: { maxStudents: null, modules: ['*'] },
  },
]

const MODULE_LABELS: Record<string, string> = {
  academic: 'Structure, classes & emplois du temps',
  attendance: 'Appel & suivi des absences',
  evaluation: 'Notes, bulletins & conseils',
  finance: 'Frais de scolarité & caisse',
  '*': 'Tous les modules inclus',
}

function formatPrice(priceMonthly: number): string {
  if (priceMonthly <= 0) return 'Gratuit'
  return `${priceMonthly.toLocaleString('fr-FR')} FCFA`
}

function formatCapacity(maxStudents: number | null | undefined): string {
  if (maxStudents == null) return 'Élèves illimités'
  return `Jusqu’à ${maxStudents.toLocaleString('fr-FR')} élèves`
}

export function PlanStep({
  plans,
  selected,
  onSelect,
}: {
  plans: PlanSummary[]
  selected: PlanCode
  onSelect: (code: PlanCode) => void
}) {
  return (
    <div className="space-y-4">
      <div
        role="radiogroup"
        aria-label="Choisir une offre"
        className="grid grid-cols-1 divide-y divide-border rounded-xs border border-border md:grid-cols-3 md:divide-x md:divide-y-0"
      >
        {plans.map((plan) => {
          const isSelected = plan.code === selected
          const isRecommended = plan.code === 'STANDARD'
          const modules = plan.features?.modules ?? []

          return (
            <button
              key={plan.code}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onSelect(plan.code)}
              className={`flex flex-col justify-between p-5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                isSelected ? 'bg-muted/60' : 'bg-background hover:bg-muted/30'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">{plan.name}</span>
                  {isRecommended ? (
                    <span className="rounded-xs border border-foreground/20 px-1.5 py-0.5 text-[11px] font-medium text-foreground">
                      Recommandé
                    </span>
                  ) : null}
                </div>

                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-xl font-semibold tracking-tight text-foreground">
                    {formatPrice(plan.priceMonthly)}
                  </span>
                  {plan.priceMonthly > 0 ? (
                    <span className="text-xs text-muted-foreground">/ mois</span>
                  ) : null}
                </div>

                <p className="mt-1 text-xs text-muted-foreground">
                  {formatCapacity(plan.features?.maxStudents)}
                </p>

                <ul className="mt-4 space-y-1.5 border-t border-border pt-3 text-xs text-muted-foreground">
                  {modules.map((mod) => (
                    <li key={mod} className="flex items-start gap-1.5">
                      <span aria-hidden="true" className="text-foreground">–</span>
                      <span>{MODULE_LABELS[mod] ?? mod}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5 flex items-center gap-2 text-xs font-medium text-foreground">
                <span
                  aria-hidden="true"
                  className={`inline-block size-3.5 rounded-xs border ${
                    isSelected ? 'border-foreground bg-foreground' : 'border-border bg-background'
                  }`}
                />
                {isSelected ? 'Offre sélectionnée' : 'Choisir cette offre'}
              </div>
            </button>
          )
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        Essai 30 jours sans carte bancaire · Modifiable à tout moment.
      </p>
    </div>
  )
}
