import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { CircleAlert, Lock, Puzzle, Server } from 'lucide-react'
import GlassSurface from '../components/GlassSurface'
import { getMe } from '../lib/auth'
import { apiFetch } from '../lib/api'
import { can, useAccess } from '../lib/access'
import { isFaultStatus, pluginStatusLabel } from '../lib/pluginStatus'
import { ErrorBlock, LoadingBlock } from '../components/PageState'
import WelcomeSection from '../components/dashboard/WelcomeSection'
import PluginLaunchpad from '../components/dashboard/PluginLaunchpad'
import type { PluginOut, HealthResponse, VaultStatusResponse } from '../lib/types'

export default function DashboardPage() {
  const { t } = useTranslation('ui')

  const { data: me } = useQuery({
    queryKey: ['me'],
    queryFn: getMe,
  })

  const {
    data: plugins,
    isError: pluginsFailed,
    error: pluginsError,
    refetch: refetchPlugins,
    isFetching: pluginsFetching,
  } = useQuery({
    queryKey: ['plugins'],
    queryFn: () => apiFetch<{ plugins: PluginOut[] }>('/api/plugins').then((r) => r.plugins),
  })
  const { data: access } = useAccess()

  const { data: health } = useQuery({
    queryKey: ['health'],
    queryFn: () => apiFetch<HealthResponse>('/api/health'),
    refetchInterval: 30_000,
  })

  const { data: vaultStatus } = useQuery({
    queryKey: ['vault-status'],
    queryFn: () => apiFetch<VaultStatusResponse>('/api/vault/status'),
    refetchInterval: 60_000,
  })

  const pluginList = plugins ?? []
  const activePlugins = pluginList.filter((p) => p.type === 'PLUGIN' && p.is_active)
  const totalPlugins = pluginList.filter((p) => p.type === 'PLUGIN')

  const vaultOk = !!vaultStatus && vaultStatus.connected && !vaultStatus.sealed
  const faulted = totalPlugins.filter((p) => isFaultStatus(p.status))

  // Aggregate health is "unknown" unless a plugin implements health(), so treat
  // unknown/ok as healthy and only flag actual error/degraded states.
  // No answer yet is "unknown", not "down".
  const coreState: TileState = !health
    ? 'unknown'
    : health.status === 'error'
      ? 'down'
      : health.status === 'degraded'
        ? 'paused'
        : 'up'

  return (
    <div className="max-w-5xl mx-auto px-6 py-8 md:px-8 flex flex-col gap-9">
      {/* Welcome */}
      <WelcomeSection me={me} health={health} vaultStatus={vaultStatus} />

      {/* What needs attention comes before everything that is fine. */}
      {faulted.length > 0 && (
        <section
          role="status"
          className="lx-card flex flex-wrap items-start gap-x-4 gap-y-3 px-4 py-3"
          style={{ borderColor: 'color-mix(in srgb, var(--lx-state-down) 45%, transparent)' }}
        >
          <CircleAlert size={18} className="mt-0.5 shrink-0 text-[var(--lx-state-down)]" aria-hidden />
          <div className="min-w-0 grow basis-64">
            <h2 className="text-sm font-semibold text-[var(--lx-text)]">
              {t('dashboard.attention_title', {
                count: faulted.length,
                defaultValue_one: '{{count}} Plugin meldet einen Fehler',
                defaultValue_other: '{{count}} Plugins melden einen Fehler',
              })}
            </h2>
            <ul className="mt-1 flex flex-col gap-0.5">
              {faulted.map((p) => (
                <li key={p.id} className="text-xs text-[var(--lx-text-muted)] break-words">
                  <span className="font-semibold text-[var(--lx-text)]">{p.name}</span>
                  {' · '}
                  {pluginStatusLabel(t, p.status)}
                  {p.error_message ? ` · ${p.error_message}` : ''}
                </li>
              ))}
            </ul>
          </div>
          {can(access, 'feature:plugins.manage') && (
            <Link to="/plugins" className="lx-btn lx-btn--secondary lx-btn--sm">
              {t('nav.plugins')}
            </Link>
          )}
        </section>
      )}

      {/* Platform stat tiles */}
      <section>
        <h2 className="lx-eyebrow mb-3">{t('dashboard.platform')}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <StatTile
            icon={Puzzle}
            label={t('dashboard.plugins_active')}
            value={plugins ? `${activePlugins.length} / ${totalPlugins.length}` : '—'}
            state={!plugins ? 'unknown' : faulted.length > 0 ? 'down' : 'up'}
          />
          <StatTile
            icon={Server}
            label={t('dashboard.core')}
            value={health?.core_version ? `v${health.core_version}` : '—'}
            state={coreState}
          />
          <StatTile
            icon={Lock}
            label={t('dashboard.vault')}
            value={vaultStatus ? vaultStateLabel(t, vaultStatus.ui_state) : '—'}
            state={!vaultStatus ? 'unknown' : vaultOk ? 'up' : 'paused'}
          />
        </div>
      </section>

      {/* Core components, apps, tools & services — sectioned launchpad. Loading
          and a failed request are their own states: neither is "no plugins". */}
      {plugins ? (
        <PluginLaunchpad plugins={pluginList} />
      ) : pluginsFailed ? (
        <ErrorBlock
          title={t('plugins_page.load_failed', { defaultValue: 'Die Plugin-Liste konnte nicht geladen werden.' })}
          error={pluginsError}
          onRetry={() => void refetchPlugins()}
          retrying={pluginsFetching}
        />
      ) : (
        <LoadingBlock />
      )}
    </div>
  )
}

type TileState = 'up' | 'down' | 'paused' | 'unknown'

/** Vault lifecycle state in words; an unknown value falls back to the raw one. */
function vaultStateLabel(t: (key: string, opts?: Record<string, unknown>) => string, state: string): string {
  const fallback: Record<string, string> = {
    ready: 'Bereit',
    needs_unseal: 'Versiegelt',
    needs_init: 'Nicht initialisiert',
  }
  return t(`dashboard.vault_state_${state}`, { defaultValue: fallback[state] ?? state })
}

function StatTile({
  icon: Icon,
  label,
  value,
  state,
}: {
  icon: React.ElementType
  label: string
  value: string
  state: TileState
}) {
  const color = `var(--lx-state-${state})`
  // Informational, not a control: no hover lift.
  return (
    <GlassSurface radius="var(--lx-radius-2xl)">
      <div className="p-4 flex items-center gap-3.5">
        <div
          className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: `color-mix(in srgb, ${color} 14%, transparent)`, color }}
        >
          <Icon size={20} aria-hidden />
        </div>
        <div className="min-w-0">
          <p className="text-2xs text-[var(--lx-text-muted)]">{label}</p>
          <p className="text-base font-semibold text-[var(--lx-text)] truncate leading-tight mt-0.5">
            {value}
          </p>
        </div>
      </div>
    </GlassSurface>
  )
}
