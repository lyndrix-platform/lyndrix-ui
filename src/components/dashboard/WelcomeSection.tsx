import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Check, Pencil, X } from 'lucide-react'
import { apiFetch } from '../../lib/api'
import { toast } from '../../lib/toast'
import { useGreeting } from '../../lib/useGreeting'
import type { MeResponse } from '../../lib/auth'
import type { HealthResponse, VaultStatusResponse } from '../../lib/types'

interface Props {
  me: MeResponse | undefined
  health: HealthResponse | undefined
  vaultStatus: VaultStatusResponse | undefined
}

export default function WelcomeSection({ me, health, vaultStatus }: Props) {
  const { t } = useTranslation('ui')
  const { greeting } = useGreeting()
  const queryClient = useQueryClient()

  const displayName = me?.full_name || me?.username || '…'
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')

  const mutation = useMutation({
    mutationFn: (full_name: string) =>
      apiFetch(`/api/users/${me?.username}`, {
        method: 'PATCH',
        body: JSON.stringify({ full_name }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] })
      setEditing(false)
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : t('common.error')),
  })

  function startEdit() {
    setDraft(me?.full_name ?? '')
    setEditing(true)
  }

  function cancelEdit() {
    setEditing(false)
    mutation.reset()
  }

  function saveEdit() {
    if (draft.trim()) mutation.mutate(draft.trim())
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') saveEdit()
    if (e.key === 'Escape') cancelEdit()
  }

  const vaultFallback: Record<string, string> = { ready: 'Bereit', needs_unseal: 'Versiegelt', needs_init: 'Nicht initialisiert' }
  const vaultLabel = vaultStatus
    ? t(`dashboard.vault_state_${vaultStatus.ui_state}`, { defaultValue: vaultFallback[vaultStatus.ui_state] ?? vaultStatus.ui_state })
    : '…'
  const coreVersion = health?.core_version ? `v${health.core_version}` : '…'
  const roles = me?.roles?.join(', ') ?? ''

  // The aggregate health status is "unknown" whenever no plugin implements
  // health() — which is the normal case — so only error/degraded are real
  // problems. Treat everything else (ok, unknown) as healthy.
  const coreHealthy = !!health && health.status !== 'error' && health.status !== 'degraded'

  return (
    <div className="flex flex-col gap-1">
      {/* Greeting row */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          {editing ? (
            <div className="flex items-center gap-2">
              <input
                autoFocus
                aria-label={t('profile_section.display_name')}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleKeyDown}
                className="lx-input !w-56 text-lg"
              />
              <button
                type="button"
                onClick={saveEdit}
                disabled={mutation.isPending}
                className="lx-icon-btn text-[var(--lx-accent)]"
                title={t('dashboard.save_name')}
                aria-label={t('dashboard.save_name')}
              >
                <Check size={16} aria-hidden />
              </button>
              <button
                type="button"
                onClick={cancelEdit}
                className="lx-icon-btn"
                title={t('dashboard.cancel_edit')}
                aria-label={t('dashboard.cancel_edit')}
              >
                <X size={16} aria-hidden />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 group">
              <h1 className="text-2xl font-light text-[var(--lx-text)]">
                {greeting},{' '}
                {/* The gradient is the wordmark's; a person's name is plain text. */}
                <span className="font-semibold">{displayName}</span>
              </h1>
              {/* Revealed on hover with a mouse; always there for keyboard and touch. */}
              <button
                type="button"
                onClick={startEdit}
                className="lx-icon-btn opacity-0 group-hover:opacity-100 focus-visible:opacity-100 coarse:opacity-100 transition-opacity"
                title={t('dashboard.edit_name')}
                aria-label={t('dashboard.edit_name')}
              >
                <Pencil size={13} aria-hidden />
              </button>
            </div>
          )}
        </div>

        {/* System status — top right */}
        <p className="text-xs text-[var(--lx-text-muted)] shrink-0 pt-1.5">
          <span
            aria-hidden
            className={`inline-block w-1.5 h-1.5 rounded-full mr-1.5 align-middle ${
              !health ? 'bg-[var(--lx-state-unknown)]' : coreHealthy ? 'bg-[var(--lx-state-up)]' : 'bg-[var(--lx-state-down)]'
            }`}
          />
          Core {coreVersion} · Vault {vaultLabel}
        </p>
      </div>

      {/* Sub-line */}
      <p className="text-xs text-[var(--lx-text-muted)]">
        @{me?.username ?? '…'}
        {roles && <> · {roles}</>}
        {me?.email && <> · {me.email}</>}
      </p>
    </div>
  )
}
