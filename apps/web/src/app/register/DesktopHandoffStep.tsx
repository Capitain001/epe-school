'use client'

import { useEffect } from 'react'

export function DesktopHandoffStep({
  schoolName,
  email,
  deepLink,
}: {
  schoolName: string
  email: string
  deepLink: string | null
}) {
  useEffect(() => {
    if (!deepLink) return
    const timer = window.setTimeout(() => {
      window.location.href = deepLink
    }, 350)
    return () => window.clearTimeout(timer)
  }, [deepLink])

  return (
    <div className="space-y-5">
      <div className="rounded-xs border border-border bg-muted/40 px-4 py-3 text-sm">
        <p className="font-medium text-foreground">{schoolName}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{email}</p>
      </div>

      {deepLink ? (
        <>
          <a
            href={deepLink}
            className="inline-flex min-h-10 w-full items-center justify-center rounded-xs bg-foreground px-4 text-sm font-medium text-background"
          >
            Ouvrir EPE school
          </a>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Si l’application ne s’ouvre pas automatiquement, revenez dans EPE school et connectez-vous avec{' '}
            <span className="font-medium text-foreground">{email}</span>.
          </p>
        </>
      ) : (
        <p className="text-sm leading-relaxed text-muted-foreground">
          Votre établissement est prêt. Revenez dans l’application EPE school et connectez-vous avec{' '}
          <span className="font-medium text-foreground">{email}</span>.
        </p>
      )}
    </div>
  )
}
