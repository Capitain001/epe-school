import { Suspense } from 'react'
import { StructureError, StructureLoading, StructureShell } from '@/components/structure/StructureShell'
import { getStudentsAction } from '@/services/student'
import StudentsManager from './StudentsManager'

async function StudentsContent() {
  const students = await getStudentsAction()
  if ('error' in students) return <StructureError title="Élèves" message={students.error ?? 'Données indisponibles.'} back={{ href: '/dashboard', label: 'Retour au tableau de bord' }} />

  return (
    <StructureShell title="Élèves" back={{ href: '/dashboard', label: 'Retour au tableau de bord' }}>
      <StudentsManager students={students.data} />
    </StructureShell>
  )
}

export default function StudentsPage() {
  return (
    <Suspense fallback={<StructureLoading />}>
      <StudentsContent />
    </Suspense>
  )
}
