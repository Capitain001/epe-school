import {
  BookOpen,
  Building2,
  CalendarDays,
  CalendarRange,
  DoorOpen,
  Layers,
  LayoutDashboard,
  School,
  Server,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react'

export type NavItem = { href: string; label: string; icon: LucideIcon }
export type NavGroup = { label?: string; items: NavItem[]; managersOnly?: boolean }

// Source unique de la navigation. `managersOnly` : groupe réservé à ADMIN / DIRECTOR.
export const NAV_GROUPS: NavGroup[] = [
  { items: [{ href: '/dashboard', label: 'Tableau de bord', icon: LayoutDashboard }] },
  { label: 'Scolarité', items: [{ href: '/students', label: 'Élèves', icon: Users }] },
  {
    label: 'Organisation',
    managersOnly: true,
    items: [
      { href: '/academic-years', label: 'Années scolaires', icon: CalendarDays },
      { href: '/structure/terms', label: 'Périodes', icon: CalendarRange },
      { href: '/structure/levels', label: 'Niveaux et séries', icon: Layers },
      { href: '/structure/subjects', label: 'Matières', icon: BookOpen },
      { href: '/structure/rooms', label: 'Salles', icon: DoorOpen },
      { href: '/structure/classes', label: 'Classes', icon: School },
    ],
  },
  {
    label: 'Administration',
    managersOnly: true,
    items: [
      { href: '/members', label: 'Membres', icon: UserCog },
      { href: '/hubs', label: 'Postes locaux', icon: Server },
      { href: '/founder', label: 'Vue multi-sites', icon: Building2 },
    ],
  },
]
