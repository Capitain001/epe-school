import { Banner, linkButtonClass, SkeletonRows } from './primitives.tsx'

/** Le serveur ne répond pas : message clair + relance. */
export function OfflineNotice({ onRetry }: { onRetry?: () => void }) {
  return (
    <Banner
      tone="warning"
      action={onRetry && <button className={linkButtonClass} onClick={onRetry}>Réessayer</button>}
    >
      Serveur injoignable. Vérifiez que l’appareil qui héberge l’école est allumé et sur le même réseau.
    </Banner>
  )
}

/** Chargement d'une liste ou d'un écran entier. */
export function LoadingList({ rows = 4 }: { rows?: number }) {
  return <SkeletonRows rows={rows} />
}
