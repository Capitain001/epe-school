import { Suspense } from 'react'
import { StructureError, StructureLoading, StructureShell } from '@/components/structure/StructureShell'
import { getAcademicYearsAction } from '@/services/academic-year'
import { getTermsAction } from '@/services/term'
import TermsManager from './TermsManager'

async function TermsContent() {
  const [terms, years] = await Promise.all([getTermsAction(), getAcademicYearsAction()])
  if ('error' in terms) return <StructureError title="Périodes" message={terms.error ?? 'Données indisponibles.'} />
  if ('error' in years) return <StructureError title="Périodes" message={years.error ?? 'Données indisponibles.'} />

  return (
    <StructureShell title="Périodes" description="Découpez chaque année scolaire en trimestres ou semestres. Une période doit rester dans les dates de son année.">
      {years.data.length === 0 ? (
        <p className="mt-8 text-sm text-muted-foreground">Créez d’abord une année scolaire.</p>
      ) : (
        <TermsManager terms={terms.data} years={years.data} />
      )}
    </StructureShell>
  )
}

export default function TermsPage() {
  return (
    <Suspense fallback={<StructureLoading />}>
      <TermsContent />
    </Suspense>
  )
}
