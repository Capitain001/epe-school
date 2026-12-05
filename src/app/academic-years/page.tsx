import Link from 'next/link'
import { Suspense } from 'react'
import { getAcademicYearsAction } from '@/services/academic-year'
import AcademicYearsManager from './AcademicYearsManager'

async function AcademicYearsContent() {
  const result = await getAcademicYearsAction()

  if ('error' in result) {
    return (
      <main className="mx-auto w-full max-w-3xl px-6 py-10">
        <Link href="/dashboard" className="text-sm underline underline-offset-4">
          Retour au tableau de bord
        </Link>
        <h1 className="mt-6 text-2xl font-semibold tracking-tight text-foreground">Années scolaires</h1>
        <p role="alert" className="mt-4 text-sm text-destructive">{result.error}</p>
      </main>
    )
  }

  return <AcademicYearsManager initialYears={result.data} />
}

export default function AcademicYearsPage() {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-3xl px-6 py-10"><p role="status">Chargement…</p></main>}>
      <AcademicYearsContent />
    </Suspense>
  )
}
