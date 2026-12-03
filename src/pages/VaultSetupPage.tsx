import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { TriangleAlert } from 'lucide-react'
import { apiFetch } from '../lib/api'
import { useSSE } from '../lib/useSSE'
import AuthFrame from '../components/AuthFrame'
import type { VaultStatusResponse } from '../lib/types'

export default function VaultSetupPage() {
  const { t } = useTranslation('ui')
  const navigate = useNavigate()
  const [confirmed, setConfirmed] = useState(false)
  const [done, setDone] = useState(false)

  const { data: vaultStatus, refetch } = useQuery({
    queryKey: ['vault-status-setup'],
    queryFn: () => apiFetch<VaultStatusResponse>('/api/vault/status', { skipAuth: true }),
    refetchInterval: 5_000,
  })

  useSSE((topic) => {
    if (topic === 'vault:status_changed') {
      // Reuse the refetch result instead of issuing a second status request.
      void refetch().then(({ data }) => {
        if (!data) return
        if (data.ui_state === 'needs_unseal') navigate('/vault-unseal', { replace: true })
        else if (data.ui_state === 'ready') navigate('/login', { replace: true })
      })
    }
  })

  const initMutation = useMutation({
    mutationFn: () => apiFetch('/api/vault/init', { method: 'POST', skipAuth: true }),
    onSuccess: () => setDone(true),
  })

  // Navigation is a side effect — return a declarative redirect instead of
  // calling navigate() during render.
  if (vaultStatus && vaultStatus.ui_state !== 'needs_init') {
    if (vaultStatus.ui_state === 'needs_unseal') return <Navigate to="/vault-unseal" replace />
    return <Navigate to="/" replace />
  }

  return (
    <AuthFrame
      wide
      title={t('vault.setup_title', { defaultValue: 'Lyndrix Setup' })}
      subtitle={t('vault.setup_subtitle', { defaultValue: 'Vault-Initialisierung' })}
    >
      {done ? (
        <div className="flex flex-col gap-3" role="status">
          <p className="p-3 rounded-md bg-lx-state-up/10 border border-lx-state-up/30 text-sm text-[var(--lx-text)]">
            {t('vault.init_done', { defaultValue: 'Vault wurde erfolgreich initialisiert. Warte auf Status-Update…' })}
          </p>
          <div className="flex justify-center pt-2">
            <div className="lx-spinner" aria-hidden />
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="p-3 rounded-md bg-lx-state-paused/10 border border-lx-state-paused/30 text-sm">
            <p className="font-semibold text-[var(--lx-text)] mb-1 flex items-center gap-1.5">
              <TriangleAlert size={14} className="text-[var(--lx-state-paused)]" aria-hidden />
              {t('vault.init_warning_title', { defaultValue: 'Achtung' })}
            </p>
            <p className="text-[var(--lx-text-muted)]">
              {t('vault.init_warning_body', {
                defaultValue:
                  'Die Vault-Initialisierung generiert die Root-Schlüssel und speichert sie verschlüsselt. Dieser Schritt kann nicht rückgängig gemacht werden.',
              })}
            </p>
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer text-sm text-[var(--lx-text)]">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 accent-[var(--lx-accent)]"
            />
            <span>
              {t('vault.init_confirm', {
                defaultValue: 'Ich verstehe, dass dieser Vorgang die Vault-Root-Schlüssel generiert.',
              })}
            </span>
          </label>

          {initMutation.isError && (
            <p role="alert" className="text-sm text-[var(--lx-text)] bg-lx-state-down/10 border border-lx-state-down/30 px-3 py-2 rounded-md">
              {initMutation.error instanceof Error
                ? initMutation.error.message
                : t('vault.init_failed', { defaultValue: 'Initialisierung fehlgeschlagen' })}
            </p>
          )}

          <button
            type="button"
            onClick={() => initMutation.mutate()}
            disabled={!confirmed || initMutation.isPending}
            className="lx-btn lx-btn--primary lx-btn--block"
          >
            {initMutation.isPending
              ? t('vault.initializing', { defaultValue: 'Initialisiere…' })
              : t('vault.init_btn', { defaultValue: 'Vault initialisieren' })}
          </button>
        </div>
      )}
    </AuthFrame>
  )
}
