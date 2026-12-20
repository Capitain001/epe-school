// Aides à trois niveaux, réutilisables par toutes les applications :
//   1. Popover               : définition courte d'un champ ou d'un statut (Échap pour fermer) ;
//   2. HelpDrawerButton      : panneau latéral, aide consultée sans quitter l'écran ;
//   3. FullScreenInfoDialogButton : explication longue en plein écran (enveloppe de ReusableDialog).
// Le texte n'est jamais écrit ici : il vient d'une entrée de catalogue (fichier de contenu de l'application).
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Drawer, Icon, type IconName } from './primitives.tsx'
import ReusableDialog from './ReusableDialog.tsx'
import type { HelpEntry } from './helpRules.ts'

const triggerClass =
  'inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

/** Contenu long d'une aide : paragraphes, puis liste facultative. */
function HelpBody({ entry }: { entry: HelpEntry }) {
  return (
    <div className="space-y-3 text-sm leading-relaxed">
      {entry.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      {entry.items && (
        <ul className="list-disc space-y-1 pl-5">
          {entry.items.map((item) => <li key={item}>{item}</li>)}
        </ul>
      )}
    </div>
  )
}

/* ───────────────────────── Niveau 1 : popover ───────────────────────── */

type PopoverProps = {
  /** Nom accessible du bouton déclencheur (obligatoire : l'icône seule ne dit rien à un lecteur d'écran). */
  label: string
  children: ReactNode
  icon?: IconName
}

/** Bulle d'aide courte. Échap, clic à côté ou perte du focus la ferme ; le focus revient sur le déclencheur après Échap. */
export function Popover({ label, children, icon = 'info' }: PopoverProps) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const rootRef = useRef<HTMLSpanElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setOpen(false)
      triggerRef.current?.focus()
    }
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onPointer)
    }
  }, [open])

  return (
    <span ref={rootRef} className="relative inline-flex">
      <button
        ref={triggerRef}
        type="button"
        className={triggerClass}
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <Icon name={icon} size={14} />
      </button>
      {open && (
        <span
          id={panelId}
          role="dialog"
          aria-modal="false"
          aria-label={label}
          className="absolute left-0 top-full z-40 mt-1 w-64 rounded-xs border border-[var(--border)] bg-[var(--background)] p-3 text-sm shadow-[var(--shadow-pop)]"
        >
          {children}
        </span>
      )}
    </span>
  )
}

/** Popover dont le texte est le résumé court d'une entrée du catalogue. */
export function HelpPopover({ entry, label }: { entry: HelpEntry; label?: string }) {
  return <Popover label={label ?? `Aide : ${entry.title}`}>{entry.short}</Popover>
}

/* ───────────────────────── Niveau 2 : panneau latéral ───────────────────────── */

/** Icône d'aide qui ouvre le `Drawer` existant ; le focus revient sur l'icône à la fermeture. */
export function HelpDrawerButton({ entry, label }: { entry: HelpEntry; label: string }) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const close = () => {
    setOpen(false)
    triggerRef.current?.focus()
  }
  return (
    <>
      <button ref={triggerRef} type="button" className={triggerClass} aria-label={label} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Icon name="info" size={14} />
      </button>
      {open && (
        <Drawer title={entry.title} onClose={close}>
          <HelpBody entry={entry} />
        </Drawer>
      )}
    </>
  )
}

/* ───────────────────────── Niveau 3 : dialogue plein écran ───────────────────────── */

/** Icône d'aide qui ouvre `ReusableDialog` (dialogue natif) avec le texte long d'une entrée du catalogue. */
export function FullScreenInfoDialogButton({ entry, label }: { entry: HelpEntry; label: string }) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const close = () => {
    setOpen(false)
    // Le navigateur rend normalement le focus ; certains (Safari) ne focalisent pas un bouton cliqué : on le fait nous-mêmes.
    triggerRef.current?.focus()
  }
  return (
    <>
      <button ref={triggerRef} type="button" className={triggerClass} aria-label={label} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Icon name="info" size={14} />
      </button>
      <ReusableDialog open={open} title={entry.title} onClose={close}>
        <HelpBody entry={entry} />
      </ReusableDialog>
    </>
  )
}
