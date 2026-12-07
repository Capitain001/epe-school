import { Suspense } from 'react'
import { StructureError, StructureLoading, StructureShell } from '@/components/structure/StructureShell'
import { getCyclesAction } from '@/services/cycle'
import { getGradeLevelsAction } from '@/services/grade-level'
import { getSeriesListAction } from '@/services/series'
import { CyclesManager, GradeLevelsManager, SeriesManager } from './LevelsManagers'

async function LevelsContent() {
  const [cycles, levels, series] = await Promise.all([getCyclesAction(), getGradeLevelsAction(), getSeriesListAction()])
  const failed = [cycles, levels, series].find((result) => 'error' in result)
  if (failed && 'error' in failed) return <StructureError title="Niveaux et séries" message={failed.error ?? 'Données indisponibles.'} />
  if ('error' in cycles || 'error' in levels || 'error' in series) return null

  return (
    <StructureShell title="Niveaux et séries" description="Définissez les cycles, les niveaux de chaque cycle, puis les séries si votre école en a.">
      <CyclesManager cycles={cycles.data} />
      {cycles.data.length === 0 ? (
        <p className="mt-10 text-sm text-muted-foreground">Créez d’abord un cycle pour pouvoir ajouter des niveaux.</p>
      ) : (
        <GradeLevelsManager levels={levels.data} cycles={cycles.data} />
      )}
      <SeriesManager series={series.data} />
    </StructureShell>
  )
}

export default function LevelsPage() {
  return (
    <Suspense fallback={<StructureLoading />}>
      <LevelsContent />
    </Suspense>
  )
}
