import type { ReactNode } from 'react'
import { PageHeader } from '@/components/app/ui'

// En-tête de page des écrans de gestion. Le conteneur <main> est fourni par le layout (app).
export function StructureShell({
  title,
  description,
  back,
  children,
}: {
  title: string
  description?: string
  back?: { href: string; label: string }
  children?: ReactNode
}) {
  return (
    <>
      <PageHeader title={title} description={description} back={back} />
      {children}
    </>
  )
}

export function StructureError({ title, message, back }: { title: string; message: string; back?: { href: string; label: string } }) {
  return (
    <StructureShell title={title} back={back}>
      <p role="alert" className="mt-6 text-sm text-destructive">
        {message}
      </p>
    </StructureShell>
  )
}

export function StructureLoading() {
  return (
    <p role="status" className="text-sm text-muted-foreground">
      Chargement…
    </p>
  )
}
