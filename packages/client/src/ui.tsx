import type { ReactNode } from 'react'

// Styles à plat : pas de card sur les formulaires, rounded-xs au maximum.
export const inputClass =
  'h-9 w-full rounded-xs border border-[var(--border)] bg-transparent px-3 text-sm outline-none focus-visible:border-[var(--foreground)]'
export const buttonClass =
  'inline-flex h-9 items-center justify-center rounded-xs bg-[var(--foreground)] px-4 text-sm font-medium text-[var(--background)] disabled:opacity-50'
export const statusButtonClass =
  'h-8 rounded-xs border border-[var(--border)] px-2.5 text-xs aria-pressed:border-[var(--foreground)] aria-pressed:bg-[var(--foreground)] aria-pressed:text-[var(--background)]'
export const linkButtonClass = 'text-sm text-[var(--muted)] underline-offset-2 hover:underline'

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5 text-sm">
      <span className="text-[var(--muted)]">{label}</span>
      {children}
    </label>
  )
}

export function Page({
  title,
  children,
  actions,
  wide,
}: {
  title: string
  children: ReactNode
  actions?: ReactNode
  wide?: boolean
}) {
  return (
    <main className={`mx-auto w-full px-6 py-10 ${wide ? 'max-w-5xl' : 'max-w-3xl'}`}>
      <div className="mb-6 flex items-center justify-between border-b border-[var(--border)] pb-3">
        <h1 className="text-lg font-semibold">{title}</h1>
        {actions}
      </div>
      {children}
    </main>
  )
}

export function FormError({ message }: { message: string | null }) {
  return message ? <p className="text-sm text-red-600">{message}</p> : null
}

export const selectClass = inputClass
export const dangerLinkClass = 'text-sm text-red-600 underline-offset-2 hover:underline'
