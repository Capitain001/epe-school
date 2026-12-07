import { Suspense } from 'react'
import { StructureError, StructureLoading } from '@/components/structure/StructureShell'
import { getAcademicYearsAction } from '@/services/academic-year'
import AcademicYearsManager from './AcademicYearsManager'

async function AcademicYearsContent() {
  const result = await getAcademicYearsAction()
  if ('error' in result) return <StructureError title="Années scolaires" message={result.error ?? 'Données indisponibles.'} />
  return <AcademicYearsManager initialYears={result.data} />
}

export default function AcademicYearsPage() {
  return (
    <Suspense fallback={<StructureLoading />}>
      <AcademicYearsContent />
    </Suspense>
  )
}
