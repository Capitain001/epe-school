import { Suspense } from 'react'
import { StructureError, StructureLoading, StructureShell } from '@/components/structure/StructureShell'
import { getAcademicYearsAction } from '@/services/academic-year'
import { getClassroomsAction } from '@/services/classroom'
import { getGradeLevelsAction } from '@/services/grade-level'
import { getSeriesListAction } from '@/services/series'
import ClassroomsManager from './ClassroomsManager'

async function ClassesContent() {
  const [classrooms, years, levels, series] = await Promise.all([
    getClassroomsAction(),
    getAcademicYearsAction(),
    getGradeLevelsAction(),
    getSeriesListAction(),
  ])
  const failed = [classrooms, years, levels, series].find((result) => 'error' in result)
  if (failed && 'error' in failed) return <StructureError title="Classes" message={failed.error ?? 'Données indisponibles.'} />
  if ('error' in classrooms || 'error' in years || 'error' in levels || 'error' in series) return null

  const missing =
    years.data.length === 0 ? 'Créez d’abord une année scolaire.' : levels.data.length === 0 ? 'Créez d’abord au moins un cycle et un niveau.' : null

  return (
    <StructureShell title="Classes" description="Créez les classes de l’année, puis rattachez-leur les matières enseignées.">
      {missing ? (
        <p className="mt-8 text-sm text-muted-foreground">{missing}</p>
      ) : (
        <ClassroomsManager classrooms={classrooms.data} years={years.data} levels={levels.data} series={series.data} />
      )}
    </StructureShell>
  )
}

export default function ClassesPage() {
  return (
    <Suspense fallback={<StructureLoading />}>
      <ClassesContent />
    </Suspense>
  )
}
