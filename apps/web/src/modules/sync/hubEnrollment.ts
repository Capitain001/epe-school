import 'server-only'
import { prisma } from '@/lib/prisma'
import { formatShortFingerprint } from '@/lib/hub/identity'
import {
  activateHubEnrollment,
  findActiveHubEnrollmentForSchool,
  findHubEnrollment,
  getHubEnrollmentsForSchool,
  revokeHubEnrollment,
  upsertPendingHubEnrollmentInTx,
} from '@/services/hub-enrollment/server'
import {
  consumeHubEnrollmentCodeInTx,
  createHubEnrollmentCode,
  findHubEnrollmentCodeByHash,
} from '@/services/hub-enrollment-code/server'
import {
  buildHubEnrollMessage,
  checkEnrollmentCodeRecord,
  generateEnrollmentCode,
  hashEnrollmentCode,
  HUB_AUTH_MAX_SKEW_MS,
  HUB_ENROLLMENT_CODE_TTL_MS,
  sha256Hex,
  verifyEd25519HexSignature,
} from './hubAuthPolicy'

const HEX_64 = /^[0-9a-f]{64}$/i

export type HubOperationResult<T> = { data: T } | { error: string; status: number }

/**
 * Génère un code d'enrôlement jetable (15 min) pour l'école d'un ADMIN connecté au cloud (§4.2).
 * Le code en clair n'est retourné qu'une seule fois ; seul son SHA-256 est stocké.
 */
export async function issueHubEnrollmentCode(input: {
  schoolId: string
  createdById: string
  now?: Date
}): Promise<{ code: string; expiresAt: Date }> {
  const now = input.now ?? new Date()
  const code = generateEnrollmentCode()
  const expiresAt = new Date(now.getTime() + HUB_ENROLLMENT_CODE_TTL_MS)

  await createHubEnrollmentCode({
    schoolId: input.schoolId,
    codeHash: hashEnrollmentCode(code),
    createdById: input.createdById,
    expiresAt,
  })

  return { code, expiresAt }
}

/**
 * Enregistre un hub en état `PENDING` côté cloud après contrôle du code jetable et de la signature Ed25519 (§4.2).
 * Aucun `schoolId` libre n'est accepté : l'école provient strictement du code émis par l'ADMIN.
 */
export async function enrollHubWithCode(input: {
  code: string
  hubId: string
  publicKeyHex: string
  timestampRaw: string | null
  signatureHex: string | null
  now?: Date
}): Promise<HubOperationResult<{ schoolId: string; hubId: string; shortCode: string; status: 'PENDING' }>> {
  const now = input.now ?? new Date()
  const hubId = input.hubId.trim()
  const publicKeyHex = input.publicKeyHex.trim().toLowerCase()

  if (!hubId || hubId.length > 128) return { error: 'Identifiant de hub invalide', status: 400 }
  if (!HEX_64.test(publicKeyHex)) return { error: 'Clé publique Ed25519 invalide', status: 400 }
  if (!input.timestampRaw || !input.signatureHex) return { error: 'En-têtes de signature manquants', status: 401 }

  const timestampMs = Number(input.timestampRaw)
  if (!Number.isSafeInteger(timestampMs) || Math.abs(now.getTime() - timestampMs) > HUB_AUTH_MAX_SKEW_MS) {
    return { error: 'Horodatage de requête invalide ou expiré', status: 401 }
  }

  const codeHash = hashEnrollmentCode(input.code)
  const record = await findHubEnrollmentCodeByHash(codeHash)
  const check = checkEnrollmentCodeRecord(record, input.code, now)
  if (!check.ok) {
    const msg =
      check.reason === 'EXPIRED'
        ? 'Code d’enrôlement expiré'
        : check.reason === 'ALREADY_USED'
          ? 'Code d’enrôlement déjà utilisé'
          : 'Code d’enrôlement invalide'
    return { error: msg, status: 401 }
  }
  if (!record) return { error: 'Code d’enrôlement invalide', status: 401 }

  const message = buildHubEnrollMessage({ hubId, codeHash, timestampMs })
  if (!verifyEd25519HexSignature(message, input.signatureHex, publicKeyHex)) {
    return { error: 'Signature Ed25519 invalide', status: 401 }
  }

  const fingerprint = sha256Hex(Buffer.from(publicKeyHex, 'hex'))
  const shortCode = formatShortFingerprint(fingerprint)

  const enrolled = await prisma.$transaction(async (tx) => {
    const consumed = await consumeHubEnrollmentCodeInTx(tx, record.id, now)
    if (!consumed) return null
    return upsertPendingHubEnrollmentInTx(tx, {
      schoolId: record.schoolId,
      hubId,
      publicKeyHex,
      fingerprint,
      shortCode,
      now,
    })
  })

  if (!enrolled) return { error: 'Code d’enrôlement déjà utilisé ou expiré', status: 401 }

  return {
    data: {
      schoolId: enrolled.schoolId,
      hubId: enrolled.hubId,
      shortCode: enrolled.shortCode,
      status: 'PENDING',
    },
  }
}

/** Active un hub `PENDING` (un seul hub `ACTIVE` autorisé par école, D16). */
export async function activateHubEnrollmentForSchool(
  schoolId: string,
  hubId: string,
): Promise<HubOperationResult<{ schoolId: string; hubId: string; shortCode: string; status: string }>> {
  const existing = await findHubEnrollment(schoolId, hubId)
  if (!existing) return { error: 'Enrôlement introuvable', status: 404 }
  if (existing.status === 'REVOKED') return { error: 'Ce hub a été révoqué : ré-enrôlez-le avec un nouveau code', status: 409 }
  if (existing.status === 'ACTIVE') {
    return { data: { schoolId: existing.schoolId, hubId: existing.hubId, shortCode: existing.shortCode, status: existing.status } }
  }

  const currentActive = await findActiveHubEnrollmentForSchool(schoolId)
  if (currentActive && currentActive.hubId !== hubId) {
    return { error: 'Un autre hub est déjà actif pour cette école : révoquez-le avant d’en activer un nouveau', status: 409 }
  }

  const updated = await activateHubEnrollment(schoolId, hubId)
  return { data: updated }
}

/** Révoque un hub : les requêtes suivantes sont refusées en 401. */
export async function revokeHubEnrollmentForSchool(
  schoolId: string,
  hubId: string,
  now: Date = new Date(),
): Promise<HubOperationResult<{ schoolId: string; hubId: string; status: string; revokedAt: Date | null }>> {
  const existing = await findHubEnrollment(schoolId, hubId)
  if (!existing) return { error: 'Enrôlement introuvable', status: 404 }
  const updated = await revokeHubEnrollment(schoolId, hubId, now)
  return { data: updated }
}

export async function listSchoolHubEnrollments(schoolId: string) {
  return getHubEnrollmentsForSchool(schoolId)
}
