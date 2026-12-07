import { NavLink, Link, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Cpu, ExternalLink, LayoutDashboard, Puzzle, Settings, Users } from 'lucide-react'
import { apiFetch } from '../../lib/api'
import { useAccess, can, pluginVisible } from '../../lib/access'
import { getPluginIcon } from '../../lib/icons'
import { groupNavEntries, navEntryPath, useNavEntries } from '../../lib/nav'
import { targetIsCurrent } from '../../lib/navMatch'
import { useHomeRoute } from '../../lib/useHomeRoute'
import { useAppTitle } from '../../lib/useAppTitle'
import { isFaultStatus, isPluginUp } from '../../lib/pluginStatus'
import LyndrixLogo from '../LyndrixLogo'
import type { NavEntryOut, PluginOut } from '../../lib/types'

const CORE_URL = import.meta.env.VITE_CORE_URL ?? 'http://localhost:8081'

const gradientText: React.CSSProperties = {
  background: 'linear-gradient(135deg, var(--lx-accent), var(--lx-accent-2))',
  WebkitBackgroundClip: 'text',
  WebkitTextFillColor: 'transparent',
  backgroundClip: 'text',
}

function SectionLabel({
  children,
  collapsed,
}: {
  children: React.ReactNode
  collapsed?: boolean
}) {
  // Collapsed, the group still needs a boundary — a rule stands in for the label.
  if (collapsed) return <div className="mx-2 mb-2 border-t border-[var(--lx-border-soft)]" role="separator" />
  return <p className="lx-eyebrow px-3 mb-1.5 select-none">{children}</p>
}

const activeItemCls =
  'rounded-lg bg-lx-accent/10 text-[var(--lx-accent)] font-medium'
const inactiveItemCls =
  'rounded-lg text-[var(--lx-text-muted)] hover:bg-[var(--lx-elevated)] hover:text-[var(--lx-text)]'
const baseItemCls =
  'flex items-center gap-3 px-3 py-2 coarse:min-h-11 text-sm transition-colors'
// Not available: dimmed, but still legible (a 40% item is unreadable on glass).
const unavailableItemCls = 'rounded-lg text-[var(--lx-text-muted)] opacity-60 cursor-not-allowed'

function NavItem({
  to,
  icon: Icon,
  label,
  collapsed,
}: {
  to: string
  icon: React.ElementType
  label: string
  collapsed?: boolean
}) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      title={collapsed ? label : undefined}
      aria-label={collapsed ? label : undefined}
      className={({ isActive }) =>
        [baseItemCls, collapsed ? 'justify-center' : '', isActive ? activeItemCls : inactiveItemCls].join(' ')
      }
    >
      <Icon size={16} className="shrink-0" aria-hidden />
      {!collapsed && <span className="truncate">{label}</span>}
    </NavLink>
  )
}

/** A plugin that is installed but cannot be opened; says why instead of only dimming. */
function UnavailableItem({
  icon: Icon,
  name,
  reason,
  collapsed,
}: {
  icon: React.ElementType
  name: string
  reason: string
  collapsed?: boolean
}) {
  return (
    <div
      className={[baseItemCls, unavailableItemCls, collapsed ? 'justify-center' : ''].join(' ')}
      title={`${name} (${reason})`}
      aria-disabled="true"
    >
      <Icon size={16} className="shrink-0" aria-hidden />
      {!collapsed && <span className="truncate">{name}</span>}
      <span className="sr-only">{collapsed ? `${name} (${reason})` : `(${reason})`}</span>
    </div>
  )
}

function PluginNavItem({
  plugin,
  onClose,
  collapsed,
}: {
  plugin: PluginOut
  onClose?: () => void
  collapsed?: boolean
}) {
  const { t } = useTranslation('ui')
  const Icon = getPluginIcon(plugin.icon)

  if (!plugin.is_active) {
    return (
      <UnavailableItem icon={Icon} name={plugin.name} reason={t('sidebar.plugin_inactive')} collapsed={collapsed} />
    )
  }

  if (plugin.react_ui && plugin.react_routes.length > 0) {
    const safeId = plugin.id.replace(/\./g, '-')
    const primaryRoute = plugin.react_routes.find((r) => r.sidebar_visible) ?? plugin.react_routes[0]
    const to = `/apps/${safeId}${primaryRoute.path}`
    return (
      <NavLink
        to={to}
        onClick={onClose}
        title={collapsed ? plugin.name : undefined}
        aria-label={collapsed ? plugin.name : undefined}
        className={({ isActive }) =>
          [baseItemCls, collapsed ? 'justify-center' : '', isActive ? activeItemCls : inactiveItemCls].join(' ')
        }
      >
        <Icon size={16} className="shrink-0" aria-hidden />
        {!collapsed && <span className="truncate">{plugin.name}</span>}
      </NavLink>
    )
  }

  if (plugin.ui_route) {
    return (
      <a
        href={`${CORE_URL}${plugin.ui_route}`}
        target="_blank"
        rel="noreferrer"
        title={collapsed ? plugin.name : undefined}
        aria-label={collapsed ? plugin.name : undefined}
        className={[baseItemCls, inactiveItemCls, collapsed ? 'justify-center' : ''].join(' ')}
        onClick={onClose}
      >
        <Icon size={16} className="shrink-0" aria-hidden />
        {!collapsed && <span className="truncate">{plugin.name}</span>}
      </a>
    )
  }

  return (
    <UnavailableItem icon={Icon} name={plugin.name} reason={t('sidebar.plugin_no_route')} collapsed={collapsed} />
  )
}

/**
 * A sidebar entry a plugin registered at runtime (core API ≥ 1.9): embedded
 * entries route to /ext/<plugin>/<id>, new-tab entries are plain links.
 */
function NavEntryItem({
  entry,
  onClose,
  collapsed,
}: {
  entry: NavEntryOut
  onClose?: () => void
  collapsed?: boolean
}) {
  const Icon = getPluginIcon(entry.icon)
  // The tooltip always carries the name: a truncated label must stay recoverable.
  const title = entry.description && !collapsed ? `${entry.label} — ${entry.description}` : entry.label
  // route = a path inside the shell (API 1.10), iframe = the embedded page.
  const to = entry.open_mode === 'route' ? entry.url : navEntryPath(entry)
  const location = useLocation()

  if (entry.open_mode === 'new_tab') {
    return (
      <a
        href={entry.url}
        target="_blank"
        rel="noreferrer"
        title={title}
        aria-label={collapsed ? entry.label : undefined}
        className={[baseItemCls, inactiveItemCls, collapsed ? 'justify-center' : ''].join(' ')}
        onClick={onClose}
      >
        <Icon size={16} className="shrink-0" aria-hidden />
        {!collapsed && <span className="flex-1 truncate">{entry.label}</span>}
        {!collapsed && <ExternalLink size={12} className="opacity-60 shrink-0" aria-hidden />}
      </a>
    )
  }

  // Entries of one plugin may share a path and differ only in the query (one
  // dashboard each). NavLink compares the path alone and would mark them all.
  if (to.includes('?')) {
    const current = targetIsCurrent(to, location.pathname, location.search)
    return (
      <Link
        to={to}
        onClick={onClose}
        title={title}
        aria-label={collapsed ? entry.label : undefined}
        aria-current={current ? 'page' : undefined}
        className={[baseItemCls, collapsed ? 'justify-center' : '', current ? activeItemCls : inactiveItemCls].join(' ')}
      >
        <Icon size={16} className="shrink-0" aria-hidden />
        {!collapsed && <span className="truncate">{entry.label}</span>}
      </Link>
    )
  }

  return (
    <NavLink
      to={to}
      onClick={onClose}
      title={title}
      aria-label={collapsed ? entry.label : undefined}
      className={({ isActive }) =>
        [baseItemCls, collapsed ? 'justify-center' : '', isActive ? activeItemCls : inactiveItemCls].join(' ')
      }
    >
      <Icon size={16} className="shrink-0" aria-hidden />
      {!collapsed && <span className="truncate">{entry.label}</span>}
    </NavLink>
  )
}

interface HealthResp {
  status?: string
  plugins?: Record<string, { status?: string }>
}

/** A health status that should count an entry as *not* up. */
function isDownStatus(s?: string): boolean {
  return s === 'down' || s === 'unhealthy' || s === 'error' || s === 'degraded'
}

/** Accent that reflects how many of `total` are up: all → up, none → down, some → paused. */
function ratioTone(up: number, total: number): string {
  if (total === 0) return 'var(--lx-text-muted)'
  if (up >= total) return 'var(--lx-state-up)'
  if (up === 0) return 'var(--lx-state-down)'
  return 'var(--lx-state-paused)'
}

function HealthRow({
  icon: Icon,
  label,
  up,
  total,
}: {
  icon: React.ElementType
  label: string
  up: number
  total: number
}) {
  const tone = ratioTone(up, total)
  const pct = total > 0 ? Math.round((up / total) * 100) : 0
  return (
    <div className="flex items-center gap-2.5">
      <Icon size={14} className="text-[var(--lx-text-muted)] shrink-0" aria-hidden />
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-1">
          <span className="text-2xs font-medium text-[var(--lx-text)]">{label}</span>
          <span className="text-2xs font-semibold tabular-nums" style={{ color: tone }}>
            {up}/{total}
          </span>
        </div>
        <div className="h-1 rounded-full overflow-hidden bg-[var(--lx-border-soft)]">
          <div
            className="h-full rounded-full transition-[width] duration-slow"
            style={{ width: `${pct}%`, background: tone }}
          />
        </div>
      </div>
    </div>
  )
}

function HealthDot({ label, up, total }: { label: string; up: number; total: number }) {
  const tone = ratioTone(up, total)
  return (
    <div className="flex flex-col items-center gap-0.5" title={`${label} ${up}/${total}`}>
      <span
        className="w-2 h-2 rounded-full"
        style={{ background: tone, boxShadow: `0 0 6px ${tone}` }}
      />
      <span className="text-3xs font-semibold tabular-nums text-[var(--lx-text-muted)]">
        {up}/{total}
      </span>
    </div>
  )
}

function SidebarHealth({
  collapsed,
  loading,
  to,
  onNavigate,
  coreUp,
  coreTotal,
  pluginUp,
  pluginTotal,
}: {
  collapsed?: boolean
  /** No module list yet — show nothing rather than a false "0/0". */
  loading?: boolean
  /** Where the summary leads (plugin management), when the user may open it. */
  to?: string
  onNavigate?: () => void
  coreUp: number
  coreTotal: number
  pluginUp: number
  pluginTotal: number
}) {
  const { t } = useTranslation('ui')
  const coreLabel = t('sidebar.health_core', { defaultValue: 'Core' })
  const pluginLabel = t('sidebar.health_plugins', { defaultValue: 'Plugins' })

  if (loading) return <div className={collapsed ? 'h-[4.25rem]' : 'h-[4.5rem]'} aria-hidden />

  const body = collapsed ? (
    <div className="flex flex-col items-center gap-2.5 py-3">
      <HealthDot label={coreLabel} up={coreUp} total={coreTotal} />
      <HealthDot label={pluginLabel} up={pluginUp} total={pluginTotal} />
    </div>
  ) : (
    <div className="lx-glass rounded-lg px-3 py-2.5 flex flex-col gap-2.5">
      <HealthRow icon={Cpu} label={coreLabel} up={coreUp} total={coreTotal} />
      <HealthRow icon={Puzzle} label={pluginLabel} up={pluginUp} total={pluginTotal} />
    </div>
  )

  if (!to) return body
  return (
    <Link
      to={to}
      onClick={onNavigate}
      className="block rounded-lg"
      aria-label={t('sidebar.health_link', {
        defaultValue: 'Systemzustand: Core {{coreUp}}/{{coreTotal}}, Plugins {{pluginUp}}/{{pluginTotal}}. Plugin-Verwaltung öffnen',
        coreUp,
        coreTotal,
        pluginUp,
        pluginTotal,
      })}
    >
      {body}
    </Link>
  )
}

export default function Sidebar({
  onClose,
  collapsed,
}: {
  onClose?: () => void
  collapsed?: boolean
}) {
  const { t } = useTranslation('ui')
  const appName = useAppTitle()

  const { data: plugins } = useQuery({
    queryKey: ['plugins'],
    queryFn: () => apiFetch<{ plugins: PluginOut[] }>('/api/plugins').then((r) => r.plugins),
  })

  const { data: health } = useQuery({
    queryKey: ['health'],
    queryFn: () => apiFetch<HealthResp>('/api/health'),
    refetchInterval: 30_000,
  })

  // Runtime sidebar entries (External Services etc.); the core already filters
  // them by the caller's plugin visibility.
  const { data: navEntries } = useNavEntries()
  const navGroups = groupNavEntries(navEntries ?? [])

  // Identity 2.0: server-derived access view gates what we render — plugins
  // the caller may not see and admin nav items are hidden (the API enforces
  // regardless; this is display hygiene).
  const { data: access } = useAccess()
  // The logo goes to the user's start page; the "Dashboard" entry below names
  // the built-in dashboard and keeps pointing at it.
  const home = useHomeRoute()

  const allModules = plugins ?? []
  // A plugin earns a sidebar entry only with a route it marked sidebar_visible —
  // settings-only plugins (External Services) stay reachable via the gear/plugins page.
  const pluginList = allModules.filter(
    (p) =>
      p.type === 'PLUGIN' &&
      p.react_ui &&
      p.react_routes.some((r) => r.sidebar_visible) &&
      pluginVisible(access, p.id),
  )

  // Health summary: Core = core modules up/total, Plugins = plugins up/total.
  // A module is "up" when active and not reporting a failing health status.
  const healthPlugins = health?.plugins ?? {}
  // Plugins: only the ones that are switched on (or faulted) count. A plugin
  // someone disabled on purpose is not a fault and must not keep the bar amber.
  const coreModules = allModules.filter((p) => p.type === 'CORE')
  const pluginModules = allModules.filter((p) => p.type === 'PLUGIN' && (p.is_active || isFaultStatus(p.status)))
  const coreUp = coreModules.filter(
    (p) => p.is_active && !isDownStatus(healthPlugins[p.id]?.status),
  ).length
  const pluginUp = pluginModules.filter(
    (p) => isPluginUp(p) && !isDownStatus(healthPlugins[p.id]?.status),
  ).length

  return (
    <div className="flex flex-col h-full select-none">
      {/* Logo */}
      <div className="px-4 py-[18px] border-b border-[var(--lx-border-soft)] shrink-0 lx-safe-top lx-safe-x [--lx-safe-top-base:18px] [--lx-safe-x-base:1rem]">
        <Link
          to={home.route}
          onClick={onClose}
          className={[
            'flex items-center gap-2.5 font-semibold tracking-tight',
            collapsed ? 'justify-center' : '',
          ].join(' ')}
          title={collapsed ? appName : undefined}
        >
          <LyndrixLogo size={20} />
          {!collapsed && <span style={gradientText}>{appName}</span>}
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 flex flex-col gap-4">
        {/* Dashboard */}
        <div onClick={onClose}>
          <NavItem to="/dashboard" icon={LayoutDashboard} label={t('nav.dashboard')} collapsed={collapsed} />
        </div>

        {/* Apps (dynamic from /api/plugins) */}
        {pluginList.length > 0 && (
          <div>
            <SectionLabel collapsed={collapsed}>{t('sidebar.section_apps')}</SectionLabel>
            {pluginList.map((plugin) => (
              <PluginNavItem
                key={plugin.id}
                plugin={plugin}
                onClose={onClose}
                collapsed={collapsed}
              />
            ))}
          </div>
        )}

        {/* Plugin-registered entries (GET /api/nav), one section per group */}
        {navGroups.map(([group, entries]) => (
          <div key={group}>
            <SectionLabel collapsed={collapsed}>
              {group === 'Services' ? t('sidebar.section_services') : group}
            </SectionLabel>
            {entries.map((entry) => (
              <NavEntryItem
                key={`${entry.plugin_id}/${entry.id}`}
                entry={entry}
                onClose={onClose}
                collapsed={collapsed}
              />
            ))}
          </div>
        ))}
      </nav>

      {/* System — pinned at bottom */}
      <div className="shrink-0 px-2 pb-2 border-t border-[var(--lx-border-soft)]" onClick={onClose}>
        <div className="pt-3">
          <SectionLabel collapsed={collapsed}>{t('sidebar.section_system')}</SectionLabel>
          <NavItem to="/settings" icon={Settings} label={t('nav.settings')} collapsed={collapsed} />
          {can(access, 'feature:users.view') && (
            <NavItem to="/users" icon={Users} label={t('nav.users')} collapsed={collapsed} />
          )}
          {can(access, 'feature:plugins.manage') && (
            <NavItem to="/plugins" icon={Puzzle} label={t('nav.plugins')} collapsed={collapsed} />
          )}
        </div>
      </div>

      {/* System health summary */}
      <div
        className={[
          'border-t border-[var(--lx-border-soft)] px-2 pt-2.5 pb-2 shrink-0',
          'lx-safe-bottom lx-safe-x [--lx-safe-bottom-base:0.5rem] [--lx-safe-x-base:0.5rem]',
        ].join(' ')}
      >
        <SidebarHealth
          collapsed={collapsed}
          loading={!plugins}
          to={can(access, 'feature:plugins.manage') ? '/plugins' : undefined}
          onNavigate={onClose}
          coreUp={coreUp}
          coreTotal={coreModules.length}
          pluginUp={pluginUp}
          pluginTotal={pluginModules.length}
        />
      </div>
    </div>
  )
}
