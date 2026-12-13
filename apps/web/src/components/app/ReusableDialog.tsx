'use client'

import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { IconButton } from '@/components/app/ui'

type Props = {
  open: boolean
  title: string
  onClose: () => void
  closeDisabled?: boolean
  hideHeader?: boolean
  children: ReactNode
}

export default function ReusableDialog({
  open,
  title,
  onClose,
  closeDisabled = false,
  hideHeader = false,
  children,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open && !dialog.open) {
      dialog.showModal()
      dialog.querySelector<HTMLButtonElement>('[data-dialog-close]')?.focus({ preventScroll: true })
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  function requestClose() {
    if (!closeDisabled) onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        requestClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose()
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto border-0 bg-background p-0 text-foreground backdrop:bg-foreground/30"
    >
      <div className="min-h-full">
        {!hideHeader && (
          <header className="border-b border-border px-6">
            <div className="flex h-16 w-full items-center justify-between gap-4">
              <h2 id={titleId} className="text-lg font-semibold">
                {title}
              </h2>
              <IconButton
                data-dialog-close
                label="Fermer"
                onClick={requestClose}
                disabled={closeDisabled}
              >
                <X aria-hidden className="size-4" />
              </IconButton>
            </div>
          </header>
        )}
        <main className={`w-full px-6 pb-8 ${hideHeader ? 'pt-6' : ''}`}>
          {hideHeader && (
            <h2 id={titleId} className="mb-5 text-lg font-semibold">
              {title}
            </h2>
          )}
          {children}
        </main>
      </div>
    </dialog>
  )
}
