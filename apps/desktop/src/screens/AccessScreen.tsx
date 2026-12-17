import { Fragment, useEffect, useState } from 'react'
import { hasData } from '@epe/types'
import { Badge, dangerLinkClass, EmptyState, FormError, Icon, linkButtonClass, toast, type Tone } from '@epe/client/ui'
import { LoadingList, OfflineNotice } from '../components/states'
import type { createApi } from '../lib/api'
import {
  buildMemberConfirmKey,
  describeDevice,
  describePerson,
  describeRoles,
  describeSessionState,
  hasUnblockableRole,
  LOGIN_KIND_LABELS,
} from '../lib/accessView'
import { formatDateTime, formatExact } from '../lib/format'
import { failureMessage, useApiData } from '../lib/useApiData'

type Api = ReturnType<typeof createApi>

const REFRESH_INTERVAL_MS = 20_000

const SESSION_TONE: Record<'ACTIVE' | 'ENDED' | 'REVOKED', Tone> = { ACTIVE: 'success', ENDED: 'neutral', REVOKED: 'danger' }

export function AccessScreen({ api }: { api: Api }) {
  const accounts = useApiData(() => api.getAccountActivityAction(), [api])
  const logins = useApiData(() => api.getRecentLoginsAction(), [api])
  const [openId, setOpenId] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Suivi quasi en direct : l'école voit les connexions sans avoir à rafraîchir.
  useEffect(() => {
    const timer = setInterval(() => {
      accounts.reload()
      logins.reload()
    }, REFRESH_INTERVAL_MS)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function applyChange(change: () => Promise<{ data?: unknown; error?: string }>) {
    setError(null)
    try {
      const res = await change()
      if (res.error) setError(res.error)
      else toast('Modification enregistrée')
    } catch (e) {
      setError(failureMessage(e))
    } finally {
      setConfirm(null)
      accounts.reload()
      logins.reload()
    }
  }

  const accountRows = accounts.result && hasData(accounts.result) ? accounts.result.data : null
  const loginRows = logins.result && hasData(logins.result) ? logins.result.data : null

  return (
    <div className="space-y-10">
      <FormError message={error} />
      {(accounts.offline || logins.offline) && (
        <OfflineNotice onRetry={() => { accounts.reload(); logins.reload() }} />
      )}

      <section>
        <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
          Comptes {accountRows && accountRows.length > 0 && <Badge>{accountRows.length}</Badge>}
        </h2>
        {!accountRows && accounts.loading && <LoadingList rows={3} />}
        {accountRows && accountRows.length === 0 && <EmptyState icon="users" title="Aucun compte" hint="Les comptes créés par l’école apparaissent ici avec leur activité." />}
        {accountRows && accountRows.length > 0 && (
          <table className="w-full text-sm">
            <thead className="text-left text-[var(--muted)]">
              <tr>
                <th className="py-2 font-normal">Compte</th>
                <th className="font-normal">Accès</th>
                <th className="font-normal">Première connexion</th>
                <th className="font-normal">Dernière connexion</th>
                <th className="font-normal">Sessions</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {accountRows.map((account) => {
                const confirmKey = buildMemberConfirmKey(account.userId)
                return (
                  <tr key={account.userId} className="border-t border-[var(--border)] align-top">
                    <td className="py-2">
                      {describePerson(account)}
                      <div className="text-[var(--muted)]">{describeRoles(account.roles)}</div>
                    </td>
                    <td>{account.blocked ? <Badge tone="danger">Bloqué</Badge> : <Badge tone="success">Actif</Badge>}</td>
                    <td>
                      {account.firstLoginAt ? formatDateTime(account.firstLoginAt) : 'Jamais connecté'}
                      {account.mustChangePassword && <div className="mt-0.5"><Badge tone="warning">mot de passe à changer</Badge></div>}
                    </td>
                    <td>{account.lastLoginAt ? formatDateTime(account.lastLoginAt) : '—'}</td>
                    <td>{account.openSessions}</td>
                    <td className="text-right">
                      {hasUnblockableRole(account.roles) ? null : account.blocked ? (
                        <button
                          className={linkButtonClass}
                          onClick={() => applyChange(() => api.unblockMemberAction({ userId: account.userId }))}
                        >
                          Débloquer
                        </button>
                      ) : confirm === confirmKey ? (
                        <span className="space-x-3">
                          <button
                            className={dangerLinkClass}
                            onClick={() => applyChange(() => api.blockMemberAction({ userId: account.userId }))}
                          >
                            Confirmer
                          </button>
                          <button className={linkButtonClass} onClick={() => setConfirm(null)}>
                            Annuler
                          </button>
                        </span>
                      ) : (
                        <button className={dangerLinkClass} onClick={() => setConfirm(confirmKey)}>
                          Bloquer
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </section>

      <section>
        <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
          Connexions récentes
          <span className="inline-flex items-center gap-1 text-xs font-normal text-[var(--muted)]">
            <Icon name="refresh" size={12} /> actualisé toutes les 20 s
          </span>
        </h2>
        {!loginRows && logins.loading && <LoadingList rows={4} />}
        {loginRows && loginRows.length === 0 && <EmptyState icon="shield" title="Aucune connexion enregistrée" hint="Chaque connexion d’un compte de l’école sera listée ici." />}
        {loginRows && loginRows.length > 0 && (
          <table className="w-full text-sm">
            <thead className="text-left text-[var(--muted)]">
              <tr>
                <th className="py-2 font-normal">Date</th>
                <th className="font-normal">Compte</th>
                <th className="font-normal">Événement</th>
                <th className="font-normal">Appareil</th>
                <th className="font-normal">État</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {loginRows.map((login) => {
                const isOpen = openId === login.id
                const mayAct = !hasUnblockableRole(login.roles)
                return (
                  <Fragment key={login.id}>
                    <tr className="border-t border-[var(--border)]">
                      <td className="py-2 tabular-nums">{formatDateTime(login.createdAt)}</td>
                      <td>{describePerson(login)}</td>
                      <td>
                        {login.kind === 'LOGIN' ? LOGIN_KIND_LABELS[login.kind] : (
                          <Badge tone={login.kind === 'NEW_DEVICE' ? 'warning' : 'accent'}>{LOGIN_KIND_LABELS[login.kind]}</Badge>
                        )}
                      </td>
                      <td>
                        {describeDevice(login.device)}
                        {login.device.blocked && <span className="ml-2 align-middle"><Badge tone="danger">bloqué</Badge></span>}
                      </td>
                      <td>
                        <Badge tone={SESSION_TONE[login.state]}>{describeSessionState(login.state, login.revokedReason)}</Badge>
                      </td>
                      <td className="text-right">
                        <button className={linkButtonClass} onClick={() => setOpenId(isOpen ? null : login.id)}>
                          {isOpen ? 'Masquer' : 'Détails'}
                        </button>
                      </td>
                    </tr>
                    {isOpen && (
                      <tr>
                        <td colSpan={6} className="pb-4">
                          <dl className="grid max-w-3xl grid-cols-[11rem_1fr] gap-x-4 gap-y-1 border-l-2 border-[var(--border)] pl-4">
                            <dt className="text-[var(--muted)]">Heure exacte</dt>
                            <dd>{formatExact(login.createdAt)}</dd>
                            <dt className="text-[var(--muted)]">Dernière activité</dt>
                            <dd>{formatExact(login.lastActivityAt)}</dd>
                            {login.revokedAt && (
                              <>
                                <dt className="text-[var(--muted)]">Coupée le</dt>
                                <dd>{formatExact(login.revokedAt)}</dd>
                              </>
                            )}
                            <dt className="text-[var(--muted)]">Adresse IP</dt>
                            <dd>{login.ipAddress ?? 'Non communiquée'}</dd>
                            <dt className="text-[var(--muted)]">Appareil</dt>
                            <dd>{describeDevice(login.device)}</dd>
                            <dt className="text-[var(--muted)]">Vu pour la première fois</dt>
                            <dd>{formatExact(login.device.firstSeenAt)}</dd>
                            <dt className="text-[var(--muted)]">Vu pour la dernière fois</dt>
                            <dd>
                              {formatExact(login.device.lastSeenAt)}
                              {login.device.lastIpAddress ? ` · ${login.device.lastIpAddress}` : ''}
                            </dd>
                            <dt className="text-[var(--muted)]">Agent utilisateur</dt>
                            <dd className="break-all">{login.userAgent ?? '—'}</dd>
                          </dl>
                          {mayAct && (
                            <div className="mt-3 flex gap-5 pl-4">
                              {login.state === 'ACTIVE' && (
                                <button
                                  className={dangerLinkClass}
                                  onClick={() => applyChange(() => api.revokeUserSessionAction({ sessionId: login.id }))}
                                >
                                  Déconnecter cette session
                                </button>
                              )}
                              {login.device.blocked ? (
                                <button
                                  className={linkButtonClass}
                                  onClick={() => applyChange(() => api.unblockUserDeviceAction({ deviceId: login.device.id }))}
                                >
                                  Débloquer l’appareil
                                </button>
                              ) : (
                                <button
                                  className={dangerLinkClass}
                                  onClick={() => applyChange(() => api.blockUserDeviceAction({ deviceId: login.device.id }))}
                                >
                                  Bloquer l’appareil
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
