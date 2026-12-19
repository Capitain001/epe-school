import { useState } from 'react'
import type { createApi } from '../../lib/api'
import { FeeStructuresPanel } from './FeeStructuresPanel'
import { StudentFeesPanel } from './StudentFeesPanel'
import { PaymentsPanel } from './PaymentsPanel'
import { MobileMoneyPanel } from './MobileMoneyPanel'
import { OverduePanel } from './OverduePanel'
import { CashSessionPanel } from './CashSessionPanel'
import { ExpensesTreasuryPanel } from './ExpensesTreasuryPanel'

type Api = ReturnType<typeof createApi>
type FinanceSubTab = 'fees' | 'payments' | 'cash' | 'treasury' | 'mobile-money' | 'overdue' | 'tariffs'

const SUB_TABS: { id: FinanceSubTab; label: string }[] = [
  { id: 'fees', label: 'Frais & soldes' },
  { id: 'payments', label: 'Encaissements' },
  { id: 'cash', label: 'Caisse' },
  { id: 'treasury', label: 'Dépenses & Trésorerie' },
  { id: 'mobile-money', label: 'Mobile Money' },
  { id: 'overdue', label: 'Relances' },
  { id: 'tariffs', label: 'Tarifs & remises' },
]

export function FinanceTab({
  api,
  academicYearId,
  classrooms,
}: {
  api: Api
  academicYearId: string | null
  classrooms: { id: string; name: string }[]
}) {
  const [sub, setSub] = useState<FinanceSubTab>('fees')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Sections finance">
        {SUB_TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={sub === item.id}
            onClick={() => setSub(item.id)}
            className="h-8 rounded-xs border border-[var(--border)] px-3 text-xs text-[var(--muted)] transition hover:bg-[var(--surface-hover)] aria-selected:border-[var(--accent)] aria-selected:bg-[var(--accent-soft)] aria-selected:font-medium aria-selected:text-[var(--accent)]"
          >
            {item.label}
          </button>
        ))}
      </div>

      {sub === 'fees' && <StudentFeesPanel api={api} academicYearId={academicYearId} classrooms={classrooms} />}
      {sub === 'payments' && <PaymentsPanel api={api} />}
      {sub === 'cash' && <CashSessionPanel api={api} />}
      {sub === 'treasury' && <ExpensesTreasuryPanel api={api} />}
      {sub === 'mobile-money' && <MobileMoneyPanel api={api} />}
      {sub === 'overdue' && <OverduePanel api={api} />}
      {sub === 'tariffs' && <FeeStructuresPanel api={api} academicYearId={academicYearId} />}
    </div>
  )
}
