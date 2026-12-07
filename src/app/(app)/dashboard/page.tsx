import { Check } from 'lucide-react'
import Link from 'next/link'
import { Suspense } from 'react'
import { PageHeader } from '@/components/app/ui'
import { StructureLoading } from '@/components/structure/StructureShell'
import { authAccess } from '@/services/auth'
import { getAcademicYearsAction } from '@/services/academic-year'
import { getClassroomsAction } from '@/services/classroom'
import { getGradeLevelsAction } from '@/services/grade-level'
import { getRoomsAction } from '@/services/room'
import { getStudentsAction } from '@/services/student'
import { getSubjectsAction } from '@/services/subject'
import { getTermsAction } from '@/services/term'

type Counted = { data: unknown[] } | { error?: string }
const count = (result: Counted) => ('data' in result ? result.data.length : null)

async function DashboardContent() {
  const access = await authAccess()
  const canManage = !!access.data && access.data.roles.some((role) => role === 'ADMIN' || role === 'DIRECTOR')

  const [students, classrooms, years, terms, levels, subjects, rooms] = await Promise.all([
    getStudentsAction(),
    getClassroomsAction(),
    getAcademicYearsAction(),
    getTermsAction(),
    getGradeLevelsAction(),
    getSubjectsAction(),
    getRoomsAction(),
  ])

  const currentYear = 'data' in years ? years.data.find((year) => year.isCurrent)?.name : undefined
  const figures = [
    { label: 'Élèves', value: count(students) },
    { label: 'Classes', value: count(classrooms) },
    { label: 'Année en cours', value: currentYear ?? null },
  ]

  const steps = [
    { href: '/academic-years', label: 'Créer l’année scolaire', done: (count(years) ?? 0) > 0 },
    { href: '/structure/terms', label: 'Définir les périodes', done: (count(terms) ?? 0) > 0 },
    { href: '/structure/levels', label: 'Ajouter les niveaux', done: (count(levels) ?? 0) > 0 },
    { href: '/structure/subjects', label: 'Ajouter les matières', done: (count(subjects) ?? 0) > 0 },
    { href: '/structure/rooms', label: 'Ajouter les salles', done: (count(rooms) ?? 0) > 0 },
    { href: '/structure/classes', label: 'Créer les classes', done: (count(classrooms) ?? 0) > 0 },
    { href: '/students', label: 'Inscrire les élèves', done: (count(students) ?? 0) > 0 },
  ]
  const remaining = steps.filter((step) => !step.done)

  return (
    <>
      <dl className="mt-6 grid grid-cols-1 divide-y divide-border border-b border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {figures.map((figure) => (
          <div key={figure.label} className="py-4 sm:px-6 sm:first:pl-0">
            <dt className="text-xs text-muted-foreground">{figure.label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{figure.value ?? '—'}</dd>
          </div>
        ))}
      </dl>

      {canManage && remaining.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-semibold text-foreground">Mise en route</h2>
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {steps.map((step) => (
              <li key={step.href}>
                <Link
                  href={step.href}
                  className="flex h-11 items-center gap-3 text-sm hover:bg-muted/50"
                >
                  <span
                    aria-hidden
                    className={`flex size-4 items-center justify-center rounded-xs border ${step.done ? 'border-foreground bg-foreground text-background' : 'border-border'}`}
                  >
                    {step.done && <Check className="size-3" />}
                  </span>
                  <span className={step.done ? 'text-muted-foreground line-through' : 'text-foreground'}>{step.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Tableau de bord" description="Vue d’ensemble de l’établissement." />
      <Suspense fallback={<div className="mt-6"><StructureLoading /></div>}>
        <DashboardContent />
      </Suspense>
    </>
  )
}
