'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import EntityManager from '@/components/structure/EntityManager'
import { optText, text, toDateInput } from '@/components/structure/values'
import { SEX_LABEL } from '@/services/student/constants'
import type { GetClassroomsDto } from '@/services/classroom'
import {
  changeEnrollmentClassAction,
  createEnrollmentAction,
  withdrawEnrollmentAction,
} from '@/services/enrollment'
import { createStudentAction, removeStudentAction, updateStudentAction, type GetStudentsDto } from '@/services/student'

type Sex = keyof typeof SEX_LABEL
type Student = GetStudentsDto[number]

const NONE = ''

// Affectation à une classe de l'année en cours : inscription, changement de classe ou retrait.
function ClassroomCell({ student, classrooms, disabled }: { student: Student; classrooms: GetClassroomsDto; disabled: boolean }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const current = student.enrollments[0]
  const currentId = current?.classroom.id ?? NONE

  // Inscription d'une autre année : on l'affiche, sans pouvoir la choisir.
  const options = [...classrooms]
  const known = options.some((c) => c.id === currentId)

  function onChange(next: string) {
    if (next === currentId) return
    setError(null)
    startTransition(async () => {
      const result =
        next === NONE && current
          ? await withdrawEnrollmentAction({ enrollmentId: current.id })
          : current
            ? await changeEnrollmentClassAction({ enrollmentId: current.id, data: { classroomId: next } })
            : await createEnrollmentAction({ studentId: student.id, classroomId: next })
      if ('error' in result) {
        setError(result.error ?? 'Une erreur est survenue.')
        return
      }
      router.refresh()
    })
  }

  return (
    <div className="grid gap-1">
      <select
        value={currentId}
        disabled={disabled || pending}
        onChange={(event) => onChange(event.target.value)}
        aria-label={`Classe de ${student.lastName} ${student.firstName}`}
        className="h-8 w-full max-w-40 rounded-xs border border-transparent bg-transparent px-1 text-sm text-muted-foreground outline-none hover:border-border focus-visible:border-border focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
      >
        <option value={NONE}>Non affecté</option>
        {current && !known && <option value={currentId}>{current.classroom.name}</option>}
        {options.map((classroom) => {
          const full = classroom.maxStudents !== null && classroom._count.enrollments >= classroom.maxStudents
          return (
            <option key={classroom.id} value={classroom.id} disabled={full && classroom.id !== currentId}>
              {classroom.name}
              {full ? ' (complète)' : ''}
            </option>
          )
        })}
      </select>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

export default function StudentsManager({
  students,
  classrooms,
  hasCurrentYear,
}: {
  students: GetStudentsDto
  classrooms: GetClassroomsDto
  hasCurrentYear: boolean
}) {
  const data = (v: Record<string, string>) => ({
    lastName: text(v.lastName),
    firstName: text(v.firstName),
    sex: (v.sex || 'MALE') as Sex,
    dateOfBirth: optText(v.dateOfBirth),
    birthPlace: optText(v.birthPlace),
  })

  return (
    <EntityManager
      title="Élèves"
      columns={[
        { header: 'Élève', cell: (s) => `${s.lastName.toUpperCase()} ${s.firstName}` },
        { header: 'Matricule', cell: (s) => s.matricule, className: 'text-muted-foreground tabular-nums' },
        {
          header: 'Classe',
          cell: (s) => <ClassroomCell student={s} classrooms={classrooms} disabled={!hasCurrentYear} />,
        },
        { header: 'Sexe', cell: (s) => SEX_LABEL[s.sex], className: 'text-muted-foreground' },
      ]}
      singular="un élève"
      emptyText="Aucun élève n’a encore été inscrit."
      items={students}
      fields={[
        { name: 'lastName', label: 'Nom', required: true, maxLength: 100 },
        { name: 'firstName', label: 'Prénoms', required: true, maxLength: 100 },
        {
          name: 'sex',
          label: 'Sexe',
          type: 'select',
          required: true,
          options: Object.entries(SEX_LABEL).map(([value, label]) => ({ value, label })),
        },
        { name: 'dateOfBirth', label: 'Date de naissance', type: 'date' },
        { name: 'birthPlace', label: 'Lieu de naissance', maxLength: 100 },
      ]}
      describe={(student) => ({
        title: `${student.lastName.toUpperCase()} ${student.firstName}`,
        subtitle: [student.matricule, student.enrollments[0]?.classroom.name ?? 'Sans classe'].join(' · '),
      })}
      toValues={(student) => ({
        lastName: student.lastName,
        firstName: student.firstName,
        sex: student.sex,
        dateOfBirth: student.dateOfBirth ? toDateInput(student.dateOfBirth) : '',
        birthPlace: student.birthPlace ?? '',
      })}
      onCreate={(v) => createStudentAction(data(v))}
      onUpdate={(id, v) => updateStudentAction({ studentId: id, data: data(v) })}
      onDelete={(id) => removeStudentAction({ studentId: id })}
    />
  )
}
