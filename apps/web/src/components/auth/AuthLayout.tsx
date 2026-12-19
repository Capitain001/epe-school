import type { ReactNode } from 'react'

export function AuthLayout({
  title,
  description,
  children,
  footer,
  wide = false,
}: {
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
}) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-6 py-12">
      <div className={wide ? 'w-full max-w-3xl' : 'w-full max-w-sm'}>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
        {description ? <p className="mt-2 text-sm text-muted-foreground">{description}</p> : null}
        <div className="mt-8">{children}</div>
        {footer ? <div className="mt-6 text-sm text-end text-muted-foreground">{footer}</div> : null}
      </div>
    </main>
  )
}
