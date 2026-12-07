import Link from 'next/link'
import type { ReactNode } from 'react'

export function StructureShell({
  title,
  description,
  back = { href: '/structure', label: 'Structure de l’école' },
  children,
}: {
  title: string
  description?: string
  back?: { href: string; label: string }
  children?: ReactNode
}) {
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10">
      <Link href={back.href} className="text-sm underline underline-offset-4">
        {back.label}
      </Link>
      <h1 className="mt-6 text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
      {description && <p className="mt-2 text-sm text-muted-foreground">{description}</p>}
      {children}
    </main>
  )
}

export function StructureError({ title, message, back }: { title: string; message: string; back?: { href: string; label: string } }) {
  return (
    <StructureShell title={title} back={back}>
      <p role="alert" className="mt-4 text-sm text-destructive">
        {message}
      </p>
    </StructureShell>
  )
}

export function StructureLoading() {
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10">
      <p role="status">Chargement…</p>
    </main>
  )
}
