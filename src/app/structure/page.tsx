import Link from 'next/link'
import { Suspense } from 'react'
import { StructureLoading, StructureShell } from '@/components/structure/StructureShell'

const SECTIONS = [
  { href: '/academic-years', title: 'Années scolaires', text: 'Années et année en cours.' },
  { href: '/structure/terms', title: 'Périodes', text: 'Trimestres ou semestres de chaque année.' },
  { href: '/structure/levels', title: 'Niveaux et séries', text: 'Cycles, niveaux (6e, 2nde…) et séries (A4, C, D…).' },
  { href: '/structure/subjects', title: 'Matières', text: 'Catalogue des matières enseignées.' },
  { href: '/structure/rooms', title: 'Salles', text: 'Salles de cours et leur capacité.' },
  { href: '/structure/classes', title: 'Classes', text: 'Classes de l’année et matières enseignées dans chacune.' },
]

export default function StructurePage() {
  return (
    <Suspense fallback={<StructureLoading />}>
      <StructureShell
        title="Structure de l’école"
        description="Configurez l’organisation pédagogique, dans cet ordre : année, périodes, niveaux, matières, salles, classes."
        back={{ href: '/dashboard', label: 'Retour au tableau de bord' }}
      >
        <ul className="mt-8 divide-y divide-border border-y border-border">
          {SECTIONS.map((section, index) => (
            <li key={section.href}>
              <Link href={section.href} className="block px-1 py-4 hover:bg-muted">
                <span className="font-medium text-foreground">
                  {index + 1}. {section.title}
                </span>
                <span className="mt-1 block text-sm text-muted-foreground">{section.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </StructureShell>
    </Suspense>
  )
}
