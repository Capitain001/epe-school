import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { StructureError, StructureLoading, StructureShell } from '@/components/structure/StructureShell'
import { getClassSubjectsAction } from '@/services/class-subject'
import { getClassroomsAction } from '@/services/classroom'
import { getSubjectsAction } from '@/services/subject'
import ClassSubjectsManager from './ClassSubjectsManager'

const BACK = { href: '/structure/classes', label: 'Classes' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function ClassSubjectsContent({ params }: { params: Promise<{ classroomId: string }> }) {
  const { classroomId } = await params
  if (!UUID.test(classroomId)) notFound()

  const [classrooms, classSubjects, subjects] = await Promise.all([
    getClassroomsAction(),
    getClassSubjectsAction(classroomId),
    getSubjectsAction(),
  ])
  const failed = [classrooms, classSubjects, subjects].find((result) => 'error' in result)
  if (failed && 'error' in failed) return <StructureError title="Matières de la classe" message={failed.error ?? 'Données indisponibles.'} back={BACK} />
  if ('error' in classrooms || 'error' in classSubjects || 'error' in subjects) return null

  const classroom = classrooms.data.find((item) => item.id === classroomId)
  if (!classroom) notFound()

  return (
    <StructureShell
      title={`Matières de ${classroom.name}`}
      description={`${classroom.gradeLevel.name} — le coefficient pondère la moyenne de chaque matière dans le bulletin.`}
      back={BACK}
    >
      {subjects.data.length === 0 ? (
        <p className="mt-8 text-sm text-muted-foreground">Créez d’abord des matières dans le catalogue.</p>
      ) : (
        <ClassSubjectsManager classroomId={classroomId} classSubjects={classSubjects.data} subjects={subjects.data} />
      )}
    </StructureShell>
  )
}

export default function ClassSubjectsPage({ params }: { params: Promise<{ classroomId: string }> }) {
  return (
    <Suspense fallback={<StructureLoading />}>
      <ClassSubjectsContent params={params} />
    </Suspense>
  )
}
