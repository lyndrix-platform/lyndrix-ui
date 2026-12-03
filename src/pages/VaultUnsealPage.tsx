import { useId, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { apiFetch } from '../lib/api'
import { useSSE } from '../lib/useSSE'
import AuthFrame from '../components/AuthFrame'
import type { VaultStatusResponse } from '../lib/types'

export default function VaultUnsealPage() {
  const { t } = useTranslation('ui')
  const navigate = useNavigate()
  const keyId = useId()
  const [key, setKey] = useState('')
  const [unsealing, setUnsealing] = useState(false)

  const { data: vaultStatus, refetch } = useQuery({
    queryKey: ['vault-status-unseal'],
    queryFn: () => apiFetch<VaultStatusResponse>('/api/vault/status', { skipAuth: true }),
    refetchInterval: 5_000,
  })

  useSSE((topic) => {
    if (topic === 'vault:status_changed') {
      // Reuse the refetch result instead of issuing a second status request.
      void refetch().then(({ data }) => {
        if (!data) return
        if (data.ui_state === 'ready') navigate('/login', { replace: true })
        else if (data.ui_state === 'needs_init') navigate('/vault-setup', { replace: true })
      })
    }
  })

  const unsealMutation = useMutation({
    // Send the operator-supplied unseal key; the backend (VaultUnsealRequest)
    // falls back to stored material when no key is provided (auto-unseal).
    mutationFn: () =>
      apiFetch('/api/vault/unseal', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ key: key || null }),
      }),
    onMutate: () => setUnsealing(true),
    onSettled: () => setUnsealing(false),
  })

  // Navigation is a side effect — return a declarative redirect instead of
  // calling navigate() during render.
  if (vaultStatus && vaultStatus.ui_state === 'ready') return <Navigate to="/login" replace />
  if (vaultStatus && vaultStatus.ui_state === 'needs_init') return <Navigate to="/vault-setup" replace />

  const isAutoUnseal = vaultStatus && !vaultStatus.sealed

  return (
    <AuthFrame
      title={t('vault.unseal_title', { defaultValue: 'Vault entsperren' })}
      subtitle={
        isAutoUnseal
          ? t('vault.auto_unseal_running', { defaultValue: 'Auto-Unseal läuft… bitte warten.' })
          : t('vault.sealed_prompt', { defaultValue: 'Die Vault ist versiegelt. Unseal-Schlüssel eingeben.' })
      }
    >
      {isAutoUnseal ? (
        <div className="flex justify-center py-4">
          <div className="lx-spinner" role="status" aria-label={t('common.loading')} />
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            unsealMutation.mutate()
          }}
          className="flex flex-col gap-4"
        >
          <div>
            <label htmlFor={keyId} className="lx-label">
              {t('vault.unseal_key', { defaultValue: 'Unseal-Schlüssel' })}
            </label>
            <input
              id={keyId}
              type="password"
              autoComplete="off"
              autoFocus
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder={t('vault.unseal_key_placeholder', { defaultValue: 'Schlüssel eingeben…' })}
              className="lx-input lx-mono"
            />
          </div>

          {unsealMutation.isError && (
            <p role="alert" className="text-sm text-[var(--lx-text)] bg-lx-state-down/10 border border-lx-state-down/30 px-3 py-2 rounded-md">
              {unsealMutation.error instanceof Error
                ? unsealMutation.error.message
                : t('vault.unseal_failed', { defaultValue: 'Entsperren fehlgeschlagen' })}
            </p>
          )}

          {unsealMutation.isSuccess && (
            <p role="status" className="text-sm text-[var(--lx-text)] bg-lx-state-up/10 border border-lx-state-up/30 px-3 py-2 rounded-md">
              {t('vault.unseal_sent', { defaultValue: 'Unseal-Anfrage gesendet. Warte auf Vault…' })}
            </p>
          )}

          <button type="submit" disabled={unsealing || unsealMutation.isPending} className="lx-btn lx-btn--primary lx-btn--block">
            {unsealing
              ? t('vault.unsealing', { defaultValue: 'Entsperre…' })
              : t('vault.unseal_btn', { defaultValue: 'Entsperren' })}
          </button>
        </form>
      )}

      {vaultStatus && (
        <div className="mt-4 pt-4 border-t border-[var(--lx-border-soft)] flex items-center gap-2 text-xs text-[var(--lx-text-muted)]">
          <span
            aria-hidden
            className={`w-1.5 h-1.5 rounded-full inline-block ${
              vaultStatus.connected ? 'bg-[var(--lx-state-up)]' : 'bg-[var(--lx-state-down)]'
            }`}
          />
          {vaultStatus.connected
            ? t('vault.reachable', { defaultValue: 'Vault erreichbar' })
            : t('vault.unreachable', { defaultValue: 'Vault nicht erreichbar' })}
          <span className="mx-1" aria-hidden>·</span>
          {vaultStatus.sealed
            ? t('vault.sealed', { defaultValue: 'versiegelt' })
            : t('vault.unsealed', { defaultValue: 'entsperrt' })}
        </div>
      )}
    </AuthFrame>
  )
}
