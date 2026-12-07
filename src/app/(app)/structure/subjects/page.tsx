import { Suspense } from 'react'
import { StructureError, StructureLoading, StructureShell } from '@/components/structure/StructureShell'
import { getSubjectsAction } from '@/services/subject'
import SubjectsManager from './SubjectsManager'

async function SubjectsContent() {
  const subjects = await getSubjectsAction()
  if ('error' in subjects) return <StructureError title="Matières" message={subjects.error ?? 'Données indisponibles.'} />

  return (
    <StructureShell title="Matières" description="Catalogue des matières de l’école. Elles sont ensuite rattachées aux classes avec leur coefficient.">
      <SubjectsManager subjects={subjects.data} />
    </StructureShell>
  )
}

export default function SubjectsPage() {
  return (
    <Suspense fallback={<StructureLoading />}>
      <SubjectsContent />
    </Suspense>
  )
}
