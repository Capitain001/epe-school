import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import {
  EmptyState,
  PageHeader,
  Section,
  Table,
  Td,
  Th,
} from '@/components/app/ui'
import { StructureLoading } from '@/components/structure/StructureShell'
import {
  describeFounderSyncStatus,
  formatFrenchDateTime,
  formatMoneyAmount,
  statusBadgeClass,
} from '@/client/hubs/hubUiHelpers'
import { getFounderOverview } from '@/modules/founder/founderOverview'
import { authAccess } from '@/services/auth'

async function FounderContent() {
  const access = await authAccess({ roles: ['ADMIN', 'DIRECTOR'] })
  if (!access.data) redirect('/dashboard')

  const overview = await getFounderOverview(access.data.user.id)
  const primaryCurrency = overview.sites[0]?.currency ?? 'XOF'
  const mixedCurrencies = new Set(overview.sites.map((s) => s.currency)).size > 1

  const figures = [
    {
      label: 'Établissements actifs',
      value: `${overview.totals.activeHubs} / ${overview.totals.sitesCount}`,
    },
    {
      label: 'Élèves inscrits',
      value: new Intl.NumberFormat('fr-FR').format(overview.totals.activeEnrollments),
    },
    {
      label: 'Encaissements cumulés',
      value: mixedCurrencies ? 'Multi-devises' : formatMoneyAmount(overview.totals.totalReceipts, primaryCurrency),
    },
    {
      label: 'Reste à recouvrer',
      value: mixedCurrencies ? 'Multi-devises' : formatMoneyAmount(overview.totals.totalUnpaid, primaryCurrency),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Vue multi-sites"
        description="Suivi consolidé des effectifs, des encaissements et de la synchronisation de vos établissements (lecture seule)."
      />

      <dl className="mt-6 grid grid-cols-1 divide-y divide-border border-b border-border sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
        {figures.map((figure) => (
          <div key={figure.label} className="py-4 lg:px-6 lg:first:pl-0">
            <dt className="text-xs text-muted-foreground">{figure.label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{figure.value}</dd>
          </div>
        ))}
      </dl>

      <Section title={`Établissements (${overview.sites.length})`}>
        {overview.sites.length === 0 ? (
          <EmptyState>
            Aucun établissement rattaché à votre compte en tant que direction ou administration.
          </EmptyState>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Établissement</Th>
                <Th>État de synchronisation</Th>
                <Th className="text-right">Élèves actifs</Th>
                <Th className="text-right">Encaissements</Th>
                <Th className="text-right">Impayés</Th>
                <Th>Dernière synchro</Th>
              </tr>
            </thead>
            <tbody>
              {overview.sites.map((site) => {
                const sync = describeFounderSyncStatus(site.syncStatus)
                return (
                  <tr key={site.schoolId}>
                    <Td className="font-medium text-foreground">{site.schoolName}</Td>
                    <Td>
                      <span className={statusBadgeClass(sync.tone)}>{sync.label}</span>
                      {sync.provisional && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Chiffres provisoires pendant la ré-synchronisation.
                        </p>
                      )}
                    </Td>
                    <Td className="text-right tabular-nums">
                      {new Intl.NumberFormat('fr-FR').format(site.activeEnrollments)}
                    </Td>
                    <Td className="text-right tabular-nums">
                      {formatMoneyAmount(site.totalReceipts, site.currency)}
                    </Td>
                    <Td className="text-right tabular-nums">
                      {formatMoneyAmount(site.totalUnpaid, site.currency)}
                    </Td>
                    <Td className="tabular-nums text-muted-foreground">
                      <div>{formatFrenchDateTime(site.lastReplicationAt)}</div>
                      {site.metricsComputedAt && (
                        <div className="mt-0.5 text-xs text-muted-foreground/80">
                          Agrégat : {formatFrenchDateTime(site.metricsComputedAt)}
                        </div>
                      )}
                    </Td>
                  </tr>
                )
              })}
            </tbody>
          </Table>
        )}
      </Section>
    </div>
  )
}

export default function FounderPage() {
  return (
    <Suspense fallback={<div className="mt-6"><StructureLoading /></div>}>
      <FounderContent />
    </Suspense>
  )
}
