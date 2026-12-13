import Link from 'next/link'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'

// Primitives visuelles de l'application : à plat, bordures fines, rounded-xs, aucun effet carte.

export const BUTTON_PRIMARY =
  'inline-flex h-9 items-center justify-center gap-2 rounded-xs bg-foreground px-3 text-sm font-medium text-background transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:pointer-events-none disabled:opacity-50'
export const BUTTON_OUTLINE =
  'inline-flex h-9 items-center justify-center gap-2 rounded-xs border border-border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:pointer-events-none disabled:opacity-50'
export const INPUT =
  'h-9 w-full rounded-xs border border-border bg-background px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring'

export function PageHeader({
  title,
  description,
  back,
  actions,
}: {
  title: string
  description?: string
  back?: { href: string; label: string }
  actions?: ReactNode
}) {
  return (
    <header className="border-b border-border pb-5">
      {back && (
        <Link href={back.href} className="mb-3 inline-block text-sm text-muted-foreground hover:text-foreground">
          ← {back.label}
        </Link>
      )}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">{title}</h1>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions}
      </div>
    </header>
  )
}

export function IconButton({
  label,
  danger,
  className,
  ...props
}: { label: string; danger?: boolean } & ComponentProps<'button'>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-8 items-center justify-center rounded-xs text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-foreground disabled:pointer-events-none disabled:opacity-50',
        danger ? 'hover:text-destructive' : 'hover:text-foreground',
        className,
      )}
      {...props}
    />
  )
}

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full min-w-[32rem] border-collapse text-left text-sm', className)}>{children}</table>
    </div>
  )
}

export function Th({ className, ...props }: ComponentProps<'th'>) {
  return (
    <th
      scope="col"
      className={cn('border-y border-border px-0 py-2.5 pr-4 text-xs font-normal text-muted-foreground', className)}
      {...props}
    />
  )
}

export function Td({ className, ...props }: ComponentProps<'td'>) {
  return <td className={cn('border-b border-border py-4 pr-4 align-middle text-foreground', className)} {...props} />
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="border-b border-border py-12 text-center text-sm text-muted-foreground">{children}</p>
}

export function Section({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn('mt-8', className)}>
      {title && <h2 className="mb-4 text-sm font-semibold text-foreground">{title}</h2>}
      {children}
    </section>
  )
}
