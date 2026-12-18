# Package UI — `@epe/ui`

Interface partagée par les applications Tauri (`apps/desktop`, `apps/teacher`) et par `@epe/client`. Présentation uniquement : pas de réseau, pas de session, pas de logique métier (seule exception : la préférence de thème dans `localStorage`).

## Contenu (`packages/ui/src`)
| Fichier | Rôle |
|---|---|
| `primitives.tsx` | classes de boutons/champs, `Icon`, `Badge`, `Avatar`, `Banner`, `EmptyState`, `Spinner`, `Skeleton`, `Field`, `FormError`, `PasswordInput`, `SearchInput`, `SectionTitle`, `Page`, `AuthPage`, `toast`/`Toaster`, `Drawer`, `ConfirmDialog` |
| `ReusableDialog.tsx` | dialogue plein écran (`<dialog>`) |
| `CommandPalette.tsx` | palette Ctrl+K (reçoit ses entrées en props) |
| `states.tsx` | `OfflineNotice`, `LoadingList` |
| `theme.ts`, `themeRules.ts` | thème clair/sombre/automatique (`initTheme`, `setThemeMode`, `useThemeMode`) et règles pures testées |
| `styles.css` | variables de couleur, base, tables à plat, animations `epe-*` |

## Utilisation
```ts
import { Banner, buttonClass, ReusableDialog, toast } from '@epe/ui'
import { initTheme, useThemeMode } from '@epe/ui/theme'
```
Point d'entrée CSS d'une application : `import '@epe/client/styles.css'` (inclut `@epe/ui/styles.css`). Une application sans `@epe/client` importe directement `@epe/ui/styles.css`. `initTheme()` s'appelle une fois avant le premier rendu.

## Règles
- Les couleurs viennent des variables CSS (`var(--accent)`…), jamais de valeurs en dur.
- Style du propriétaire : formulaires à plat (pas d'effet card), `rounded-xs` au maximum, peu de texte.
- Un composant va dans `@epe/ui` dès qu'il sert à deux écrans ou à deux applications et ne dépend d'aucune donnée métier. Ce qui lit l'API ou la session reste dans l'application ou dans `@epe/client`.
- `@epe/ui` ne dépend d'aucun autre package `@epe/*`.
- `apps/web` n'utilise pas ce package : il garde ses composants shadcn/base-ui.

## Tests
`bun test src` dans `packages/ui` (règles du thème).
