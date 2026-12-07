'use client'

import { ChevronLeft, ChevronRight, LogOut, Menu, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'
import { authClient } from '@/lib/auth-client'
import { cn } from '@/lib/utils'
import { NAV_GROUPS } from './nav'

type Props = {
  schoolName: string
  user: { name: string; email: string }
  canManage: boolean
}

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

function SidebarContent({
  schoolName,
  user,
  canManage,
  onNavigate,
  collapsed = false,
  onToggleCollapse,
}: Props & { onNavigate?: () => void; collapsed?: boolean; onToggleCollapse?: () => void }) {
  const pathname = usePathname()
  const router = useRouter()
  const [leaving, setLeaving] = useState(false)

  async function signOut() {
    setLeaving(true)
    await authClient.signOut()
    router.replace('/login')
  }

  const groups = NAV_GROUPS.filter((group) => canManage || !group.managersOnly)

  return (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-14 shrink-0 items-center border-b border-sidebar-border', collapsed ? 'justify-center px-2' : 'justify-between px-4')}>
        <span className={cn('truncate text-sm font-semibold text-foreground', collapsed && 'sr-only')}>{schoolName}</span>
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Développer le menu' : 'Réduire le menu'}
            title={collapsed ? 'Développer le menu' : 'Réduire le menu'}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-xs text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
          >
            {collapsed ? <ChevronRight aria-hidden className="size-4" /> : <ChevronLeft aria-hidden className="size-4" />}
          </button>
        )}
      </div>

      <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto px-2 py-3">
        {groups.map((group, index) => (
          <div key={group.label ?? index} className={cn(index > 0 && 'mt-5')}>
            {group.label && !collapsed && <p className="px-2 pb-1 text-xs text-muted-foreground">{group.label}</p>}
            <ul className="grid gap-0.5">
              {group.items.map(({ href, label, icon: Icon }) => {
                const active = isActive(pathname, href)
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      title={collapsed ? label : undefined}
                      className={cn(
                        'flex h-8 items-center rounded-xs text-sm transition-colors',
                        collapsed ? 'justify-center px-0' : 'gap-2.5 px-2',
                        active
                          ? 'bg-sidebar-accent font-medium text-foreground'
                          : 'text-muted-foreground hover:bg-sidebar-accent hover:text-foreground',
                      )}
                    >
                      <Icon aria-hidden className="size-4 shrink-0" />
                      <span className={cn('truncate', collapsed && 'sr-only')}>{label}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className={cn('flex shrink-0 items-center border-t border-sidebar-border py-3', collapsed ? 'justify-center px-2' : 'gap-2 px-4')}>
        <div className={cn('min-w-0 flex-1', collapsed && 'sr-only')}>
          <p className="truncate text-sm font-medium text-foreground">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          disabled={leaving}
          aria-label="Se déconnecter"
          title="Se déconnecter"
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-xs text-muted-foreground hover:bg-sidebar-accent hover:text-foreground disabled:opacity-50"
        >
          <LogOut aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  )
}

export default function AppSidebar(props: Props) {
  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  return (
    <>
      {/* Desktop : colonne fixe */}
      <aside className={cn('sticky top-0 hidden h-svh shrink-0 border-r border-sidebar-border bg-sidebar transition-[width] duration-200 md:block', collapsed ? 'w-16' : 'w-60')}>
        <SidebarContent {...props} collapsed={collapsed} onToggleCollapse={() => setCollapsed((value) => !value)} />
      </aside>

      {/* Mobile : barre + tiroir */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background px-4 md:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Ouvrir le menu"
          className="inline-flex size-8 items-center justify-center rounded-xs text-foreground hover:bg-muted"
        >
          <Menu aria-hidden className="size-5" />
        </button>
        <span className="truncate text-sm font-semibold text-foreground">{props.schoolName}</span>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label="Fermer le menu"
            className="absolute inset-0 bg-foreground/40"
            onClick={() => setOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-64 max-w-[85vw] border-r border-sidebar-border bg-sidebar">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Fermer le menu"
              className="absolute right-2 top-3 inline-flex size-8 items-center justify-center rounded-xs text-muted-foreground hover:bg-sidebar-accent"
            >
              <X aria-hidden className="size-4" />
            </button>
            <SidebarContent {...props} onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
    </>
  )
}

export function SidebarSkeleton() {
  return (
    <aside
      aria-hidden
      className="sticky top-0 hidden h-svh w-60 shrink-0 border-r border-sidebar-border bg-sidebar md:block"
    />
  )
}
