import { useCallback, useId, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { RefreshCw, ArrowUpCircle, Trash2, Check, Package, Plus, Settings, ChevronDown, Activity, ScrollText } from 'lucide-react'
import Dialog from '../components/Dialog'
import PageHeader from '../components/PageHeader'
import { ErrorBlock, LoadingBlock } from '../components/PageState'
import LogModal from '../components/LogModal'
import Switch from '../components/Switch'
import Tabs from '../components/Tabs'
import { apiFetch } from '../lib/api'
import { toast } from '../lib/toast'
import { getPluginIcon } from '../lib/icons'
import { pluginStatusLabel, pluginStatusTone, STATUS_TONE_COLOR } from '../lib/pluginStatus'
import type { PluginOut, MarketplacePlugin } from '../lib/types'
import PluginSettingsModal from '../components/PluginSettingsModal'
import PluginOperationsBar from '../components/PluginOperationsBar'
import { FilteredEmpty, KindBadge, PluginFilterBar, TagChips } from '../components/PluginFilters'
import { kindDescription, kindLabel } from '../lib/pluginKinds'
import {
  NO_FILTERS,
  applyFilters,
  groupByKind,
  kindCounts,
  parseFilters,
  writeFilters,
  type PluginFilters,
} from '../lib/pluginFilters'

/** Filter state of the page (lives in the URL) as handed to both tabs. */
interface FilterControls {
  filters: PluginFilters
  update: (patch: Partial<PluginFilters>, opts?: { replace?: boolean }) => void
  clear: () => void
}

// ─── Shared styles ────────────────────────────────────────────────────────────

const inputCls = 'lx-input'

// ─── Status dot ───────────────────────────────────────────────────────────────

function StatusDot({ status }: { status: string }) {
  // Decorative: the status badge on the same card carries the label.
  return (
    <span
      className="inline-block w-2 h-2 rounded-full shrink-0 mt-0.5"
      style={{ background: STATUS_TONE_COLOR[pluginStatusTone(status)] }}
      aria-hidden
    />
  )
}

// ─── Icon button ──────────────────────────────────────────────────────────────

function IconBtn({
  onClick,
  disabled,
  title,
  variant = 'ghost',
  children,
}: {
  onClick: () => void
  disabled?: boolean
  title: string
  variant?: 'ghost' | 'danger'
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      className={`lx-icon-btn ${variant === 'danger' ? 'lx-icon-btn--danger' : ''}`}
    >
      {children}
    </button>
  )
}

// ─── Confirm dialog ───────────────────────────────────────────────────────────

function ConfirmDialog({
  title,
  message,
  onConfirm,
  onCancel,
  loading,
}: {
  title: string
  message: string
  onConfirm: () => void
  onCancel: () => void
  loading: boolean
}) {
  const { t } = useTranslation('ui')
  return (
    <Dialog
      title={title}
      onClose={onCancel}
      size="sm"
      footer={
        <>
          <button type="button" onClick={onCancel} className="lx-btn lx-btn--secondary" data-autofocus>
            {t('plugins_page.cancel')}
          </button>
          <button type="button" onClick={onConfirm} disabled={loading} className="lx-btn lx-btn--danger">
            {loading ? t('plugins_page.please_wait') : t('plugins_page.confirm')}
          </button>
        </>
      }
    >
      <p className="text-sm text-[var(--lx-text-muted)]">{message}</p>
    </Dialog>
  )
}

// ─── Install dialog ───────────────────────────────────────────────────────────

function InstallDialog({ initialRepoUrl = '', onClose }: { initialRepoUrl?: string; onClose: () => void }) {
  const { t } = useTranslation('ui')
  const queryClient = useQueryClient()
  const formId = useId()
  const [repoUrl, setRepoUrl] = useState(initialRepoUrl)
  const [version, setVersion] = useState('latest')
  const [refreshCount, setRefreshCount] = useState(0)

  const { data: versions, isFetching: versionsFetching } = useQuery({
    queryKey: ['plugin-versions', repoUrl, refreshCount],
    queryFn: () =>
      apiFetch<{ versions: string[] }>(
        `/api/plugins/versions?url=${encodeURIComponent(repoUrl)}${refreshCount > 0 ? '&force_refresh=true' : ''}`,
      ).then((r) => r.versions),
    enabled: repoUrl.length > 10,
  })

  const installMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/plugins/install', {
        method: 'POST',
        body: JSON.stringify({ url: repoUrl, version }),
      }),
    onSuccess: () => {
      toast.success(t('plugins_page.install_started'))
      void queryClient.invalidateQueries({ queryKey: ['plugins'] })
      onClose()
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('plugins_page.install_failed'))
    },
  })

  return (
    <Dialog
      title={t('plugins_page.install_title')}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="lx-btn lx-btn--secondary">
            {t('plugins_page.cancel')}
          </button>
          <button type="submit" form={formId} disabled={!repoUrl || installMutation.isPending} className="lx-btn lx-btn--primary">
            {installMutation.isPending ? t('plugins_page.installing') : t('plugins_page.install_btn')}
          </button>
        </>
      }
    >
      <form
        id={formId}
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (repoUrl && !installMutation.isPending) installMutation.mutate()
        }}
      >
          <div>
            <label htmlFor={`${formId}-repo`} className="lx-label">
              {t('plugins_page.repo_url')}
            </label>
            <input
              id={`${formId}-repo`}
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              data-autofocus
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/lyndrix-platform/lyndrix-plugin-…"
              className="lx-input"
            />
          </div>

          <div>
            <label htmlFor={`${formId}-version`} className="lx-label">
              {t('plugins_page.version_label')}
              {versionsFetching && <span className="ml-2 text-[var(--lx-accent)]">{t('common.loading')}</span>}
            </label>
            <div className="flex gap-1.5">
              <select
                id={`${formId}-version`}
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                disabled={versionsFetching}
                className="lx-select flex-1"
              >
                <option value="latest">latest</option>
                {(versions ?? []).map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setRefreshCount((c) => c + 1)}
                disabled={versionsFetching || repoUrl.length <= 10}
                title={t('plugins_page.refresh_versions')}
                aria-label={t('plugins_page.refresh_versions')}
                className="lx-icon-btn shrink-0"
              >
                <RefreshCw size={14} className={versionsFetching ? 'animate-spin' : ''} aria-hidden />
              </button>
            </div>
          </div>

          {installMutation.isError && (
            <p role="alert" className="text-xs text-[var(--lx-state-down)] bg-lx-state-down/10 px-3 py-2 rounded-md">
              {installMutation.error instanceof Error ? installMutation.error.message : t('plugins_page.install_failed')}
            </p>
          )}
      </form>
    </Dialog>
  )
}

// ─── Upgrade dialog ───────────────────────────────────────────────────────────

function UpgradeDialog({ plugin, onClose }: { plugin: PluginOut; onClose: () => void }) {
  const { t } = useTranslation('ui')
  const queryClient = useQueryClient()
  const formId = useId()
  const [version, setVersion] = useState('latest')
  const [refreshCount, setRefreshCount] = useState(0)

  const { data: versions, isFetching: versionsFetching } = useQuery({
    queryKey: ['plugin-versions', plugin.repo_url, refreshCount],
    queryFn: () =>
      apiFetch<{ versions: string[] }>(
        `/api/plugins/versions?url=${encodeURIComponent(plugin.repo_url!)}${refreshCount > 0 ? '&force_refresh=true' : ''}`,
      ).then((r) => r.versions),
    enabled: !!plugin.repo_url,
  })

  const upgradeMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/plugins/${plugin.id}/upgrade`, {
        method: 'POST',
        body: JSON.stringify({ version }),
      }),
    onSuccess: () => {
      toast.success(t('plugins_page.upgrading_toast', { name: plugin.name }))
      void queryClient.invalidateQueries({ queryKey: ['plugins'] })
      onClose()
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('plugins_page.update_failed'))
    },
  })

  return (
    <Dialog
      title={t('plugins_page.upgrade_title', { name: plugin.name })}
      subtitle={t('plugins_page.current_version', { version: plugin.version })}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <button type="button" onClick={onClose} className="lx-btn lx-btn--secondary">
            {t('plugins_page.cancel')}
          </button>
          <button type="submit" form={formId} disabled={upgradeMutation.isPending} className="lx-btn lx-btn--primary">
            {upgradeMutation.isPending ? t('plugins_page.upgrading') : t('plugins_page.upgrade_btn')}
          </button>
        </>
      }
    >
      <form
        id={formId}
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!upgradeMutation.isPending) upgradeMutation.mutate()
        }}
      >
          <div>
            <label htmlFor={`${formId}-version`} className="lx-label">
              {t('plugins_page.target_version')}
              {versionsFetching && <span className="ml-2 text-[var(--lx-accent)]">{t('common.loading')}</span>}
            </label>
            <div className="flex gap-1.5">
              <select
                id={`${formId}-version`}
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                disabled={versionsFetching}
                className="lx-select flex-1"
              >
                <option value="latest">latest</option>
                {(versions ?? []).map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setRefreshCount((c) => c + 1)}
                disabled={versionsFetching}
                title={t('plugins_page.refresh_versions')}
                aria-label={t('plugins_page.refresh_versions')}
                className="lx-icon-btn shrink-0"
              >
                <RefreshCw size={14} className={versionsFetching ? 'animate-spin' : ''} aria-hidden />
              </button>
            </div>
          </div>

          {upgradeMutation.isError && (
            <p role="alert" className="text-xs text-[var(--lx-state-down)] bg-lx-state-down/10 px-3 py-2 rounded-md">
              {upgradeMutation.error instanceof Error ? upgradeMutation.error.message : t('plugins_page.update_failed')}
            </p>
          )}
      </form>
    </Dialog>
  )
}

// ─── Health dialog ────────────────────────────────────────────────────────────

interface PluginHealth {
  status?: string
  details?: Record<string, unknown>
  latency_ms?: number | null
}

interface HealthResp {
  status?: string
  plugins?: Record<string, PluginHealth>
}

function healthTone(status?: string): string {
  switch (status) {
    case 'ok':
      return 'var(--lx-state-up)'
    case 'error':
      return 'var(--lx-state-down)'
    case 'degraded':
      return 'var(--lx-state-paused)'
    default:
      return 'var(--lx-text-muted)'
  }
}

function healthBadgeClass(status?: string): string {
  switch (status) {
    case 'ok':
      return 'lx-badge--up'
    case 'error':
      return 'lx-badge--down'
    case 'degraded':
      return 'lx-badge--paused'
    default:
      return 'lx-badge--muted'
  }
}

/** i18n key for a short health-state label, shown on the card badge. */
function healthStateLabelKey(status?: string): string {
  switch (status) {
    case 'ok':
      return 'plugins_page.health_state_ok'
    case 'error':
      return 'plugins_page.health_state_error'
    case 'degraded':
      return 'plugins_page.health_state_degraded'
    default:
      return 'plugins_page.health_state_unknown'
  }
}

function HealthDialog({ plugin, onClose }: { plugin: PluginOut; onClose: () => void }) {
  const { t } = useTranslation('ui')
  const endpoint = `/api/health`

  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ['health'],
    queryFn: () => apiFetch<HealthResp>(endpoint),
    refetchOnMount: 'always',
  })

  const entry = data?.plugins?.[plugin.id]
  const tone = healthTone(entry?.status)

  return (
    <Dialog
      title={t('plugins_page.health_title', { name: plugin.name })}
      subtitle={<span className="lx-mono">GET {endpoint}</span>}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={() => void refetch()} disabled={isFetching} className="lx-btn lx-btn--secondary">
            <RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} aria-hidden />
            {t('plugins_page.health_refresh')}
          </button>
          <button type="button" onClick={onClose} className="lx-btn lx-btn--secondary">
            {t('plugins_page.health_close')}
          </button>
        </>
      }
    >
      {isFetching && !data ? (
        <div className="flex justify-center py-8">
          <div className="lx-spinner" role="status" aria-label={t('common.loading')} />
        </div>
      ) : isError ? (
        <p role="alert" className="text-xs text-[var(--lx-state-down)] bg-lx-state-down/10 px-3 py-2 rounded-md">
          {t('plugins_page.health_fetch_failed')}
        </p>
      ) : !entry ? (
        <p className="text-sm text-[var(--lx-text-muted)] py-4">
          {t('plugins_page.health_no_data')}
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <div className="flex flex-col gap-1">
              <span className="lx-eyebrow">
                {t('plugins_page.health_status')}
              </span>
              <span className="inline-flex items-center gap-1.5 text-sm font-medium" style={{ color: tone }}>
                <span className="w-2 h-2 rounded-full" style={{ background: tone }} aria-hidden />
                {entry.status ?? 'unknown'}
              </span>
            </div>
            {entry.latency_ms != null && (
              <div className="flex flex-col gap-1">
                <span className="lx-eyebrow">
                  {t('plugins_page.health_latency')}
                </span>
                <span className="text-sm font-medium text-[var(--lx-text)] tabular-nums">
                  {entry.latency_ms} ms
                </span>
              </div>
            )}
          </div>

          {entry.details && Object.keys(entry.details).length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="lx-eyebrow">
                {t('plugins_page.health_details')}
              </span>
              <pre className="text-2xs font-mono text-[var(--lx-text)] bg-[var(--lx-elevated-glass)] px-3 py-2.5 rounded-md overflow-x-auto whitespace-pre-wrap break-words max-h-60">
                {JSON.stringify(entry.details, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}

    </Dialog>
  )
}

// ─── Plugin card ──────────────────────────────────────────────────────────────

function PluginCard({ plugin, activeTag, onTag, showKind = true }: { plugin: PluginOut; activeTag: string | null; onTag: (tag: string | null) => void; showKind?: boolean }) {
  const { t } = useTranslation('ui')
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [confirmUninstall, setConfirmUninstall] = useState(false)
  const [showUpgrade, setShowUpgrade] = useState(false)
  const [showError, setShowError] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showHealth, setShowHealth] = useState(false)
  const [showLogs, setShowLogs] = useState(false)
  const hasSettings = (plugin.settings_schema?.length ?? 0) > 0 || !!plugin.settings_ui_route

  function openSettings() {
    if (plugin.settings_ui_route) {
      const safeId = plugin.id.replace(/\./g, '-')
      navigate(`/apps/${safeId}${plugin.settings_ui_route}`)
    } else {
      setShowSettings(true)
    }
  }

  const Icon = getPluginIcon(plugin.icon)

  // Health is only reported for active plugins; shared ['health'] key dedups
  // this fetch across all cards, the sidebar widget and the health dialog.
  const { data: healthData } = useQuery({
    queryKey: ['health'],
    queryFn: () => apiFetch<HealthResp>('/api/health'),
    refetchInterval: 30_000,
    enabled: plugin.is_active,
  })
  const healthEntry = healthData?.plugins?.[plugin.id]

  const actionMutation = useMutation({
    mutationFn: (action: 'enable' | 'disable' | 'reload' | 'uninstall') =>
      apiFetch(`/api/plugins/${plugin.id}/${action}`, { method: 'POST' }),
    onSuccess: (_data, action) => {
      // Full sentences in their own keys: stitching the name onto a button label
      // produced "Server Manager neuladen", which reads as a command.
      const name = plugin.name
      const msgs: Record<string, string> = {
        enable: t('plugins_page.toast_enabled', { name, defaultValue: '{{name}} wurde aktiviert.' }),
        disable: t('plugins_page.toast_disabled', { name, defaultValue: '{{name}} wurde deaktiviert.' }),
        reload: t('plugins_page.toast_reloading', { name, defaultValue: '{{name}} wird neu geladen.' }),
        uninstall: t('plugins_page.toast_uninstalling', { name, defaultValue: '{{name}} wird deinstalliert.' }),
      }
      toast.success(msgs[action])
      void queryClient.invalidateQueries({ queryKey: ['plugins'] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('plugins_page.action_failed'))
    },
  })

  const isBusy = actionMutation.isPending
  const isPlugin = plugin.type === 'PLUGIN'

  const statusBadge = `lx-badge--${pluginStatusTone(plugin.status)}`

  return (
    <>
      {confirmUninstall && (
        <ConfirmDialog
          title={t('plugins_page.uninstall_title', { name: plugin.name })}
          message={t('plugins_page.uninstall_message')}
          onConfirm={() => {
            actionMutation.mutate('uninstall')
            setConfirmUninstall(false)
          }}
          onCancel={() => setConfirmUninstall(false)}
          loading={isBusy}
        />
      )}

      {showUpgrade && plugin.repo_url && (
        <UpgradeDialog plugin={plugin} onClose={() => setShowUpgrade(false)} />
      )}

      {showSettings && (
        <PluginSettingsModal
          pluginId={plugin.id}
          pluginName={plugin.name}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showHealth && (
        <HealthDialog plugin={plugin} onClose={() => setShowHealth(false)} />
      )}

      {showLogs && plugin.log_source && (
        <LogModal
          source={plugin.log_source}
          title={plugin.name}
          onClose={() => setShowLogs(false)}
        />
      )}

      <div className="rounded-xl bg-[var(--lx-surface-glass)] backdrop-blur-[var(--lx-blur-md)] backdrop-saturate-150 border border-[var(--lx-border-soft)] overflow-hidden transition-colors hover:border-[var(--lx-border)]">
        {/* Header */}
        <div className="p-4 flex gap-3">
          <div
            className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 text-[var(--lx-accent)]"
            style={{ background: 'color-mix(in srgb, var(--lx-accent) 12%, transparent)' }}
          >
            <Icon size={20} />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <StatusDot status={plugin.status} />
              <span className="text-sm font-semibold text-[var(--lx-text)]">{plugin.name}</span>
              <span className="text-xs text-[var(--lx-text-muted)] font-mono shrink-0">
                v{plugin.version}
              </span>
              {showKind && <KindBadge kind={plugin.kind} />}
              {plugin.update_available && plugin.latest_version && (
                <span
                  className="shrink-0 px-1.5 py-0.5 rounded text-3xs font-medium bg-lx-accent/15 text-[var(--lx-accent)]"
                  title={t('plugins_page.update_available_tip', { version: plugin.latest_version })}
                >
                  {t('plugins_page.update_available', { version: plugin.latest_version })}
                </span>
              )}
            </div>
            <p className="text-2xs text-[var(--lx-text-muted)] mt-0.5 truncate font-mono">
              {plugin.id}
            </p>
            {plugin.description && (
              <p className="text-xs text-[var(--lx-text-muted)] mt-1.5 line-clamp-2">
                {plugin.description}
              </p>
            )}
            <TagChips tags={plugin.tags} activeTag={activeTag} onSelect={onTag} />
            {actionMutation.isError && (
              <p className="text-xs text-[var(--lx-state-down)] mt-1">
                {actionMutation.error instanceof Error ? actionMutation.error.message : t('plugins_page.action_failed')}
              </p>
            )}
            {showError && plugin.error_message && (
              <div className="mt-2 p-2 rounded-md bg-lx-state-down/10 border border-lx-state-down/20">
                <p className="text-2xs text-[var(--lx-state-down)] font-mono break-all leading-relaxed">
                  {plugin.error_message}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-col items-end gap-1.5 shrink-0">
            {plugin.error_message ? (
              <button
                type="button"
                onClick={() => setShowError((v) => !v)}
                title={t('plugins_page.show_error')}
                aria-expanded={showError}
                className={`lx-badge ${statusBadge} cursor-pointer hover:opacity-80 transition-opacity`}
              >
                {pluginStatusLabel(t, plugin.status)}
                <ChevronDown size={11} className={showError ? 'rotate-180' : ''} aria-hidden />
              </button>
            ) : (
              <span className={`lx-badge ${statusBadge}`}>
                {pluginStatusLabel(t, plugin.status)}
              </span>
            )}
            {plugin.runtime && plugin.runtime.phase !== 'ready' && (
              <span
                className="lx-badge lx-badge--muted inline-flex items-center gap-1.5"
                title={plugin.runtime.message ?? undefined}
              >
                {plugin.runtime.phase !== 'degraded' && (
                  <span className="w-2.5 h-2.5 border-[1.5px] border-[var(--lx-accent)] border-t-transparent rounded-full animate-spin" aria-hidden />
                )}
                {t(`plugin_runtime.${plugin.runtime.phase}`, { defaultValue: plugin.runtime.phase })}
                {plugin.runtime.progress && plugin.runtime.progress.total > 0 && (
                  <span className="font-mono">
                    {t('plugin_runtime.progress', { done: plugin.runtime.progress.done, total: plugin.runtime.progress.total, defaultValue: '{{done}} of {{total}}' })}
                  </span>
                )}
              </span>
            )}
            {isPlugin && plugin.is_active && (
              <button
                type="button"
                onClick={() => setShowHealth(true)}
                title={t('plugins_page.health_btn')}
                className={`lx-badge ${healthBadgeClass(healthEntry?.status)} cursor-pointer hover:opacity-80 transition-opacity`}
              >
                <span className="lx-dot" />
                {t(healthStateLabelKey(healthEntry?.status))}
              </button>
            )}
            {plugin.react_ui && <span className="lx-badge lx-badge--accent">React</span>}
          </div>
        </div>

        {/* Logs — available for EVERY module type (core rows included) */}
        {!isPlugin && plugin.log_source && (
          <div className="flex items-center justify-end px-4 py-2 border-t border-[var(--lx-border-soft)] bg-lx-elevated-glass/40">
            <IconBtn onClick={() => setShowLogs(true)} title={t('plugins_page.logs_btn')}>
              <ScrollText size={14} />
            </IconBtn>
          </div>
        )}

        {/* Action bar — only for user-managed plugins */}
        {isPlugin && (
          <div className="flex items-center justify-between px-4 py-2.5 border-t border-[var(--lx-border-soft)] bg-lx-elevated-glass/40">
            <div className="flex items-center gap-2">
              <Switch
                checked={plugin.is_active}
                onChange={() =>
                  actionMutation.mutate(plugin.is_active ? 'disable' : 'enable')
                }
                disabled={isBusy}
                label={plugin.is_active ? t('plugins_page.disable') : t('plugins_page.enable')}
              />
              <span className="text-xs text-[var(--lx-text-muted)]">
                {plugin.is_active ? t('plugins_page.status_active') : t('plugins_page.status_inactive')}
              </span>
            </div>

            <div className="flex items-center gap-0.5">
              {plugin.log_source && (
                <IconBtn onClick={() => setShowLogs(true)} title={t('plugins_page.logs_btn')}>
                  <ScrollText size={14} />
                </IconBtn>
              )}

              {plugin.is_active && (
                <IconBtn
                  onClick={() => setShowHealth(true)}
                  disabled={isBusy}
                  title={t('plugins_page.health_btn')}
                >
                  <Activity size={14} />
                </IconBtn>
              )}

              <IconBtn
                onClick={() => actionMutation.mutate('reload')}
                disabled={isBusy}
                title={t('plugins_page.reload')}
              >
                <RefreshCw size={14} />
              </IconBtn>

              {hasSettings && (
                <IconBtn
                  onClick={openSettings}
                  disabled={isBusy}
                  title={t('plugins_page.settings_btn')}
                >
                  <Settings size={14} />
                </IconBtn>
              )}

              {plugin.repo_url && (
                <IconBtn
                  onClick={() => setShowUpgrade(true)}
                  disabled={isBusy}
                  title={t('plugins_page.upgrade')}
                >
                  <ArrowUpCircle size={14} />
                </IconBtn>
              )}

              <span className="w-px h-4 mx-1.5 bg-[var(--lx-border)]" aria-hidden />
              <IconBtn
                onClick={() => setConfirmUninstall(true)}
                disabled={isBusy}
                title={t('plugins_page.uninstall')}
                variant="danger"
              >
                <Trash2 size={14} />
              </IconBtn>
            </div>
          </div>
        )}
      </div>
    </>
  )
}

// ─── Installed tab ────────────────────────────────────────────────────────────

function InstalledTab({ filters, update, clear }: FilterControls) {
  const { t } = useTranslation('ui')
  const [showInstall, setShowInstall] = useState(false)

  const { data: plugins, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['plugins'],
    queryFn: () => apiFetch<{ plugins: PluginOut[] }>('/api/plugins').then((r) => r.plugins),
  })

  if (isLoading) return <LoadingBlock />
  // No list at all and the request failed: say so. With a previous list in the
  // cache the page keeps showing it (the query retries in the background).
  if (isError && !plugins) {
    return (
      <ErrorBlock
        title={t('plugins_page.load_failed', { defaultValue: 'Die Plugin-Liste konnte nicht geladen werden.' })}
        error={error}
        onRetry={() => void refetch()}
        retrying={isFetching}
      />
    )
  }

  const all = plugins ?? []
  const allPlugins = all.filter((p) => p.type === 'PLUGIN')
  // Kind is a plugin concept: the kind filter and the kind counts look at the
  // plugins only. Core modules answer to search and tag, and drop out while a
  // kind is selected.
  const pluginModules = applyFilters(allPlugins, filters)
  const coreModules = filters.kind === null ? applyFilters(all.filter((p) => p.type !== 'PLUGIN'), filters) : []
  const shownCount = pluginModules.length + coreModules.length
  const totalPlugins = allPlugins.length
  const filtersActive = filters.kind !== null || filters.tag !== null || filters.q.trim() !== ''
  // Group by kind only when it tells something: not while one kind is selected
  // (the list is that kind already) and not when every plugin is an app.
  const groups = groupByKind(pluginModules)
  const showGroupHeadings = filters.kind === null && groups.some((g) => g.kind !== 'app')
  const setTag = (tag: string | null) => update({ tag })

  // The badge repeats what a kind heading or an active kind filter already says.
  const showKind = !showGroupHeadings && filters.kind === null
  const renderCard = (p: PluginOut) => (
    <PluginCard key={p.id} plugin={p} activeTag={filters.tag} onTag={setTag} showKind={showKind} />
  )

  return (
    <>
      {showInstall && <InstallDialog onClose={() => setShowInstall(false)} />}

      <div className="flex flex-col gap-6">
        {all.length > 0 && (
          <PluginFilterBar
            filters={filters}
            onChange={update}
            onClear={clear}
            kinds={kindCounts(allPlugins)}
            kindTotal={allPlugins.length}
            // A kind filter looks at plugins only; search and tag also cover core modules.
            total={filters.kind !== null ? totalPlugins : all.length}
            shown={shownCount}
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* While a filter is on, the result line above is the count that matters. */}
          <span className="text-xs text-[var(--lx-text-muted)]">
            {filtersActive ? '' : t('plugins_page.installed_count', { count: totalPlugins })}
          </span>
          <button type="button" onClick={() => setShowInstall(true)} className="lx-btn lx-btn--primary lx-btn--sm">
            <Plus size={14} aria-hidden />
            {t('plugins_page.install_plugin_btn')}
          </button>
        </div>

        {pluginModules.length > 0 && !showGroupHeadings && (
          <section>
            <h2 className="lx-eyebrow mb-3">
              {t('plugins_page.section_plugins')}
            </h2>
            <div className="flex flex-col gap-2">{pluginModules.map(renderCard)}</div>
          </section>
        )}

        {pluginModules.length > 0 && showGroupHeadings && (
          <section className="flex flex-col gap-5">
            <h2 className="lx-eyebrow -mb-2">
              {t('plugins_page.section_plugins')}
            </h2>
            {groups.map((g) => (
              <div key={g.kind} role="group" aria-labelledby={`kind-heading-${g.kind}`}>
                <h3 id={`kind-heading-${g.kind}`} className="flex items-baseline gap-2 mb-2">
                  <span className="text-sm font-semibold text-[var(--lx-text)]">{kindLabel(t, g.kind)}</span>
                  <span className="font-mono text-2xs text-[var(--lx-text-muted)]">{g.items.length}</span>
                  <span className="text-xs font-normal text-[var(--lx-text-muted)] truncate">
                    {kindDescription(t, g.kind)}
                  </span>
                </h3>
                <div className="flex flex-col gap-2">{g.items.map(renderCard)}</div>
              </div>
            ))}
          </section>
        )}

        {coreModules.length > 0 && (
          <section>
            <h2 className="lx-eyebrow mb-3">
              {t('plugins_page.section_core')}
            </h2>
            <div className="flex flex-col gap-2">{coreModules.map(renderCard)}</div>
          </section>
        )}

        {all.length > 0 && shownCount === 0 && <FilteredEmpty onClear={clear} />}

        {all.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <Package size={32} className="text-[var(--lx-text-muted)] opacity-60" aria-hidden />
            <p className="text-sm text-[var(--lx-text-muted)]">
              {t('plugins_page.no_modules')}
            </p>
            <button onClick={() => setShowInstall(true)} className="lx-btn lx-btn--primary">
              {t('plugins_page.install_first')}
            </button>
          </div>
        )}
      </div>
    </>
  )
}

// ─── Marketplace tab ──────────────────────────────────────────────────────────

interface CustomRepo {
  id: string
  repo_url: string
  name?: string
  description?: string
  enabled?: boolean
  has_token?: boolean
}

function MarketplaceTab({ filters, update, clear }: FilterControls) {
  const { t } = useTranslation('ui')
  const queryClient = useQueryClient()
  const [installPlugin, setInstallPlugin] = useState<MarketplacePlugin | null>(null)
  const [upgradePlugin, setUpgradePlugin] = useState<PluginOut | null>(null)
  const [newRepoUrl, setNewRepoUrl] = useState('')
  const [repoToRemove, setRepoToRemove] = useState<CustomRepo | null>(null)

  const { data: marketplace, error: marketplaceError, refetch: refetchMarketplace } = useQuery({
    queryKey: ['marketplace'],
    queryFn: () =>
      apiFetch<{ plugins: MarketplacePlugin[] }>('/api/plugins/marketplace').then(
        (r) => r.plugins,
      ),
  })

  const { data: installedPlugins } = useQuery({
    queryKey: ['plugins'],
    queryFn: () => apiFetch<{ plugins: PluginOut[] }>('/api/plugins').then((r) => r.plugins),
  })

  const { data: customRepos } = useQuery({
    queryKey: ['custom-repos'],
    queryFn: () =>
      apiFetch<{ repos: CustomRepo[] }>('/api/plugins/custom-repos').then((r) => r.repos),
  })

  const addRepoMutation = useMutation({
    mutationFn: (url: string) =>
      apiFetch('/api/plugins/custom-repos', {
        method: 'POST',
        body: JSON.stringify({ repo_url: url }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['custom-repos'] })
      void queryClient.invalidateQueries({ queryKey: ['marketplace'] })
      setNewRepoUrl('')
      toast.success(t('plugins_page.repo_added'))
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('plugins_page.repo_add_failed'))
    },
  })

  const removeRepoMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/plugins/custom-repos/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['custom-repos'] })
      void queryClient.invalidateQueries({ queryKey: ['marketplace'] })
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : t('common.error')),
    onSettled: () => setRepoToRemove(null),
  })

  const filteredMarketplace = applyFilters(marketplace ?? [], filters)

  const installedByUrl = new Map(
    (installedPlugins ?? [])
      .filter((p) => p.repo_url)
      .map((p) => [p.repo_url!, p]),
  )

  return (
    <>
      {installPlugin && (
        <InstallDialog
          initialRepoUrl={installPlugin.repo_url}
          onClose={() => setInstallPlugin(null)}
        />
      )}
      {upgradePlugin && (
        <UpgradeDialog plugin={upgradePlugin} onClose={() => setUpgradePlugin(null)} />
      )}
      {repoToRemove && (
        <ConfirmDialog
          title={t('plugins_page.remove_repo_title', { defaultValue: 'Plugin-Quelle entfernen?' })}
          message={t('plugins_page.remove_repo_body', {
            url: repoToRemove.repo_url,
            defaultValue: '{{url}} wird aus dem Marketplace entfernt. Bereits installierte Plugins bleiben erhalten.',
          })}
          onConfirm={() => removeRepoMutation.mutate(repoToRemove.id)}
          onCancel={() => setRepoToRemove(null)}
          loading={removeRepoMutation.isPending}
        />
      )}

      {/* Available plugins */}
      <section className="mb-8">
        <h2 className="lx-eyebrow mb-3">
          {t('plugins_page.marketplace_available')}
        </h2>

        {!marketplace && !marketplaceError && <LoadingBlock compact />}
        {!marketplace && marketplaceError && (
          <ErrorBlock
            compact
            title={t('plugins_page.marketplace_load_failed', { defaultValue: 'Der Marketplace konnte nicht geladen werden.' })}
            error={marketplaceError}
            onRetry={() => void refetchMarketplace()}
          />
        )}

        {marketplace && marketplace.length === 0 && (
          <p className="text-sm text-[var(--lx-text-muted)] py-6 text-center">
            {t('plugins_page.marketplace_empty')}
          </p>
        )}

        {marketplace && marketplace.length > 0 && (
          <div className="mb-5">
            <PluginFilterBar
              filters={filters}
              onChange={update}
              onClear={clear}
              kinds={kindCounts(marketplace)}
              kindTotal={marketplace.length}
              total={marketplace.length}
              shown={filteredMarketplace.length}
            />
          </div>
        )}

        {marketplace && marketplace.length > 0 && filteredMarketplace.length === 0 && (
          <FilteredEmpty onClear={clear} />
        )}

        {marketplace && filteredMarketplace.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredMarketplace.map((mp) => {
              const Icon = getPluginIcon(mp.icon)
              const installedEntry = installedByUrl.get(mp.repo_url)
              const isInstalled = !!installedEntry

              return (
                <div
                  key={mp.repo_url}
                  className="rounded-xl bg-[var(--lx-surface-glass)] backdrop-blur-[var(--lx-blur-md)] backdrop-saturate-150 border border-[var(--lx-border-soft)] overflow-hidden transition-colors hover:border-[var(--lx-border)]"
                >
                  <div className="p-4 flex gap-3">
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 text-[var(--lx-accent-2)]"
                      style={{
                        background: 'color-mix(in srgb, var(--lx-accent-2) 12%, transparent)',
                      }}
                    >
                      <Icon size={20} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-[var(--lx-text)]">{mp.name}</p>
                        {mp.version && (
                          <span className="text-3xs text-[var(--lx-text-muted)] font-mono shrink-0">
                            v{mp.version}
                          </span>
                        )}
                        <KindBadge kind={mp.kind} />
                      </div>
                      {mp.author && (
                        <p className="text-2xs text-[var(--lx-text-muted)] mt-0.5">
                          {mp.author}
                        </p>
                      )}
                      {mp.description && (
                        <p className="text-xs text-[var(--lx-text-muted)] mt-1.5 line-clamp-2">
                          {mp.description}
                        </p>
                      )}
                      <TagChips tags={mp.tags} activeTag={filters.tag} onSelect={(tag) => update({ tag })} />
                    </div>
                  </div>

                  <div className="flex items-center justify-between px-4 py-2.5 border-t border-[var(--lx-border-soft)] bg-lx-elevated-glass/40">
                    {isInstalled && installedEntry ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-[var(--lx-state-up)]">
                        <Check size={12} />
                        <span>{t('plugins_page.installed_badge')}</span>
                        <span className="font-mono px-1.5 py-0.5 rounded bg-lx-state-up/10">
                          v{installedEntry.version}
                        </span>
                      </span>
                    ) : (
                      <span />
                    )}

                    {isInstalled && installedEntry ? (
                      <button
                        onClick={() => setUpgradePlugin(installedEntry)}
                        className="lx-btn lx-btn--secondary lx-btn--sm"
                      >
                        {t('plugins_page.change_version')}
                      </button>
                    ) : (
                      <button onClick={() => setInstallPlugin(mp)} className="lx-btn lx-btn--primary lx-btn--sm">
                        {t('plugins_page.install_btn')}
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Custom repos */}
      <section>
        <h2 className="lx-eyebrow mb-3">
          {t('plugins_page.custom_repos')}
        </h2>

        <div className="rounded-xl bg-[var(--lx-surface-glass)] backdrop-blur-[var(--lx-blur-md)] backdrop-saturate-150 border border-[var(--lx-border-soft)] overflow-hidden transition-colors hover:border-[var(--lx-border)]">
          {(customRepos ?? []).length > 0 && (
            <div className="divide-y divide-[var(--lx-border-soft)]">
              {(customRepos ?? []).map((repo) => (
                <div key={repo.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="flex-1 min-w-0">
                    {repo.name && (
                      <p className="text-xs font-medium text-[var(--lx-text)] mb-0.5">
                        {repo.name}
                      </p>
                    )}
                    <p className="text-xs font-mono text-[var(--lx-text-muted)] truncate">
                      {repo.repo_url}
                    </p>
                  </div>
                  {repo.has_token && (
                    <span className="text-3xs text-[var(--lx-accent)] px-1.5 py-0.5 rounded border border-lx-accent/30 shrink-0">
                      Token
                    </span>
                  )}
                  <IconBtn
                    onClick={() => setRepoToRemove(repo)}
                    disabled={removeRepoMutation.isPending}
                    title={t('plugins_page.remove_repo', { defaultValue: 'Quelle entfernen' })}
                    variant="danger"
                  >
                    <Trash2 size={14} aria-hidden />
                  </IconBtn>
                </div>
              ))}
            </div>
          )}

          {(customRepos ?? []).length === 0 && (
            <p className="text-xs text-[var(--lx-text-muted)] px-4 pt-4 pb-0">
              {t('plugins_page.no_custom_repos')}
            </p>
          )}

          <div className="flex gap-2 px-4 pb-4 pt-3">
            <input
              type="text"
              value={newRepoUrl}
              onChange={(e) => setNewRepoUrl(e.target.value)}
              placeholder="https://github.com/org/lyndrix-plugin-collection"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newRepoUrl.trim())
                  addRepoMutation.mutate(newRepoUrl.trim())
              }}
              className={`${inputCls} flex-1 text-xs`}
            />
            <button
              onClick={() => {
                if (newRepoUrl.trim()) addRepoMutation.mutate(newRepoUrl.trim())
              }}
              disabled={!newRepoUrl.trim() || addRepoMutation.isPending}
              className="lx-btn lx-btn--primary lx-btn--sm shrink-0"
            >
              {t('plugins_page.add_repo')}
            </button>
          </div>
        </div>
      </section>
    </>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

function UpdateAllButton() {
  const { t } = useTranslation('ui')
  const queryClient = useQueryClient()
  const [confirm, setConfirm] = useState(false)
  const { data: plugins } = useQuery({
    queryKey: ['plugins'],
    queryFn: () => apiFetch<{ plugins: PluginOut[] }>('/api/plugins').then((r) => r.plugins),
  })
  const outdated = (plugins ?? []).filter((p) => p.type === 'PLUGIN' && p.update_available && p.latest_version)

  const mutation = useMutation({
    mutationFn: () =>
      apiFetch<{ count: number; started: { plugin_id: string; version: string }[] }>(
        '/api/plugins/upgrade-all',
        { method: 'POST' },
      ),
    onSuccess: (r) => {
      setConfirm(false)
      toast.success(t('plugins_page.update_all_started', { count: r.count }))
      void queryClient.invalidateQueries({ queryKey: ['plugin-operations'] })
      void queryClient.invalidateQueries({ queryKey: ['plugins'] })
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : t('plugins_page.update_failed')),
  })

  if (outdated.length === 0) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirm(true)}
        className="lx-btn lx-btn--secondary lx-btn--sm shrink-0"
        title={t('plugins_page.update_all_tip', { count: outdated.length })}
      >
        <ArrowUpCircle size={14} aria-hidden />
        {t('plugins_page.update_all', { count: outdated.length })}
      </button>
      {confirm && (
        <Dialog
          title={t('plugins_page.update_all_confirm_title')}
          onClose={() => setConfirm(false)}
          footer={
            <>
              <button type="button" onClick={() => setConfirm(false)} className="lx-btn lx-btn--secondary" data-autofocus>
                {t('plugins_page.cancel')}
              </button>
              <button type="button" onClick={() => mutation.mutate()} disabled={mutation.isPending} className="lx-btn lx-btn--primary">
                {mutation.isPending ? t('plugins_page.upgrading') : t('plugins_page.update_all_confirm_btn')}
              </button>
            </>
          }
        >
          <p className="text-sm text-[var(--lx-text-muted)] mb-4">{t('plugins_page.update_all_confirm_body')}</p>
          <ul className="flex flex-col gap-1.5">
            {outdated.map((p) => (
              <li key={p.id} className="flex items-center justify-between text-sm">
                <span className="text-[var(--lx-text)] truncate">{p.name}</span>
                <span className="lx-mono text-xs text-[var(--lx-text-muted)] shrink-0 ml-3">
                  {p.version} → {p.latest_version}
                </span>
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </>
  )
}

export default function PluginsPage() {
  const { t } = useTranslation('ui')
  // Tab and filters live in the query string (?tab=…&kind=…&tag=…&q=…): a
  // filtered view can be linked, survives a reload, and back/forward step
  // through it. Typing replaces the entry instead of piling up history.
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'marketplace' ? 'marketplace' : 'installed'
  const filters = useMemo(() => parseFilters(params), [params])

  const update = useCallback(
    (patch: Partial<PluginFilters>, opts?: { replace?: boolean }) => {
      setParams((prev) => writeFilters(prev, { ...parseFilters(prev), ...patch }), { replace: !!opts?.replace })
    },
    [setParams],
  )
  const clear = useCallback(() => {
    setParams((prev) => writeFilters(prev, NO_FILTERS))
  }, [setParams])
  // The tabs list different things (kinds, tags): a filter does not carry over.
  const changeTab = (id: string) => setParams(id === 'marketplace' ? { tab: id } : {})

  return (
    <div className="max-w-5xl mx-auto px-6 py-8 md:px-8">
      <PageHeader
        title={t('plugins_page.page_title')}
        subtitle={t('plugins_page.page_subtitle')}
        actions={<UpdateAllButton />}
      />

      {/* Cluster-wide install/upgrade progress (core 1.8) */}
      <PluginOperationsBar />

      <Tabs
        tabs={[
          { id: 'installed', label: t('plugins_page.tab_installed') },
          { id: 'marketplace', label: t('plugins_page.tab_marketplace') },
        ]}
        active={tab}
        onChange={changeTab}
        label={t('plugins_page.page_title')}
        className="mb-6"
      />

      {tab === 'installed' && <InstalledTab filters={filters} update={update} clear={clear} />}
      {tab === 'marketplace' && <MarketplaceTab filters={filters} update={update} clear={clear} />}
    </div>
  )
}
