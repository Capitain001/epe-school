/// <reference types="vite/client" />
import { getDocumentExtension, getDocumentKind } from '../../lib/documentAttachments'

// Icônes officielles facultatives : déposer pdf.svg, word.svg ou image.svg dans src/assets/file-icons/.
// Sans fichier, l'icône générique ci-dessous est utilisée.
const OFFICIAL_ICONS = import.meta.glob<string>('../../assets/file-icons/*.svg', { eager: true, query: '?url', import: 'default' })

/** Icône visuelle dédiée au format du fichier (reconnue par son extension). */
export function DocumentFileIcon({ name }: { name: string }) {
  const kind = getDocumentKind(name)
  const ext = getDocumentExtension(name).toUpperCase()

  const official = OFFICIAL_ICONS[`../../assets/file-icons/${kind}.svg`]
  if (official) return <img src={official} alt="" className="h-9 w-9 shrink-0 object-contain" />

  if (kind === 'pdf') {
    return (
      <span
        className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-xs border border-[var(--danger)]/30 bg-[var(--danger)]/10 text-[var(--danger)]"
        aria-hidden="true"
      >
        <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6" />
        </svg>
        <span className="text-[9px] font-bold leading-none tracking-tight">PDF</span>
      </span>
    )
  }

  if (kind === 'image') {
    return (
      <span
        className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-xs border border-[var(--success)]/30 bg-[var(--success)]/10 text-[var(--success)]"
        aria-hidden="true"
      >
        <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <path d="m21 15-5-5L5 21" />
        </svg>
        <span className="text-[9px] font-bold leading-none tracking-tight">{ext.slice(0, 4) || 'IMG'}</span>
      </span>
    )
  }

  if (kind === 'word') {
    return (
      <span
        className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-xs border border-[var(--accent)]/30 bg-[var(--accent)]/10 text-[var(--accent)]"
        aria-hidden="true"
      >
        <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6M8 13h8M8 17h5" />
        </svg>
        <span className="text-[9px] font-bold leading-none tracking-tight">DOC</span>
      </span>
    )
  }

  return (
    <span
      className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-xs border border-[var(--border)] bg-[var(--surface-hover)] text-[var(--muted)]"
      aria-hidden="true"
    >
      <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6" />
      </svg>
      {ext && <span className="text-[9px] font-semibold leading-none tracking-tight">{ext.slice(0, 4)}</span>}
    </span>
  )
}
