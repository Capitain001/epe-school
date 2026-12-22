// Règles pures de l'écran « Synchronisation cloud » côté hub (apps/desktop).
// Testable sans interface ni réseau ; aucune construction d'URL dans le JSX.
import type { Tone } from '@epe/ui'

export interface CloudLinkStatus {
  configured: boolean
  cloudUrl: string | null
  hubId: string
  shortCode: string
  linked: boolean
  lastReplicatedSeq: number
  lastAckAt: string | null
  authPaused: boolean
  failures: number
  lastError: string | null
}

export function buildCloudLinkPath(hubUrl: string) {
  return `${hubUrl.replace(/\/+$/, '')}/api/hub/cloud-link`
}

/** Normalise la saisie en blocs de 4 caractères majuscules séparés par des tirets (`XXXX-XXXX-XXXX-XXXX`). */
export function formatEnrollmentCodeInput(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 16)
  const parts: string[] = []
  for (let i = 0; i < clean.length; i += 4) {
    parts.push(clean.slice(i, i + 4))
  }
  return parts.join('-')
}

/** Valide le code avant envoi ; renvoie un message d'erreur clair ou `null`. */
export function validateEnrollmentCodeInput(raw: string): string | null {
  const normalized = raw.replace(/[\s-]+/g, '').toUpperCase()
  if (normalized.length === 0) return 'Saisissez le code généré sur le portail cloud.'
  if (normalized.length < 8) return 'Le code semble incomplet (au moins 8 caractères attendus).'
  if (!/^[A-Z0-9]+$/.test(normalized)) return 'Le code ne doit contenir que des lettres et des chiffres.'
  return null
}

export function describeCloudLinkStatus(state: CloudLinkStatus): {
  label: string
  tone: Tone
  hint: string
} {
  if (!state.configured) {
    return {
      label: 'Mode local uniquement',
      tone: 'neutral',
      hint: 'Aucune adresse cloud n’est définie sur ce poste (variable EPE_CLOUD_URL absente). L’école fonctionne normalement en réseau local.',
    }
  }
  if (state.authPaused) {
    return {
      label: 'Accès révoqué',
      tone: 'danger',
      hint: state.lastError || 'Le portail cloud a refusé ce poste. Générez un nouveau code d’enrôlement sur le portail pour le relier à nouveau.',
    }
  }
  if (!state.linked) {
    return {
      label: 'Non relié',
      tone: 'warning',
      hint: 'Saisissez un code d’enrôlement généré par un administrateur sur le portail cloud pour démarrer la réplication.',
    }
  }
  if (state.failures > 0) {
    return {
      label: 'Reprise en attente',
      tone: 'warning',
      hint: state.lastError
        ? `Dernier échec : ${state.lastError}. Une nouvelle tentative partira automatiquement.`
        : 'Le portail cloud était temporairement injoignable. Une nouvelle tentative partira automatiquement.',
    }
  }
  if (!state.lastAckAt) {
    return {
      label: 'En attente de validation',
      tone: 'accent',
      hint: 'Comparez l’empreinte courte ci-dessous avec celle affichée sur le portail cloud, puis activez ce poste depuis le portail.',
    }
  }
  return {
    label: 'Synchronisé',
    tone: 'success',
    hint: 'Les données de l’école sont répliquées automatiquement vers le portail cloud toutes les 30 secondes.',
  }
}
