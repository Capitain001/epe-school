import { hasData } from '@epe/types'
import { Suspense } from 'react'
import { StructureError, StructureLoading, StructureShell } from '@/components/structure/StructureShell'
import { getAcademicYearsAction } from '@/services/academic-year'
import { getClassroomsAction } from '@/services/classroom'
import { getStudentsAction } from '@/services/student'
import StudentsManager from './StudentsManager'

async function StudentsContent() {
  const [students, years] = await Promise.all([getStudentsAction(), getAcademicYearsAction()])
  if ('error' in students) return <StructureError title="Élèves" message={students.error ?? 'Données indisponibles.'} />

  // Les affectations se font dans les classes de l'année en cours.
  const currentYear = hasData(years) ? years.data.find((year) => year.isCurrent) : undefined
  const classrooms = currentYear ? await getClassroomsAction(currentYear.id) : { data: [] }

  return (
    <StructureShell title="Élèves" description="Dossiers des élèves et classe de l’année en cours.">
      <StudentsManager
        students={students.data}
        classrooms={hasData(classrooms) ? classrooms.data : []}
        hasCurrentYear={!!currentYear}
      />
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
