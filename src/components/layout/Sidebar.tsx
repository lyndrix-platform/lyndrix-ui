import { NavLink, Link, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ExternalLink, LayoutDashboard, Settings } from 'lucide-react'
import { apiFetch } from '../../lib/api'
import { useAccess, pluginVisible } from '../../lib/access'
import { getPluginIcon } from '../../lib/icons'
import { groupNavEntries, navEntryPath, useNavEntries } from '../../lib/nav'
import { targetIsCurrent } from '../../lib/navMatch'
import { useHomeRoute } from '../../lib/useHomeRoute'
import { useAppTitle } from '../../lib/useAppTitle'
import { useSystemHealth } from '../../lib/useSystemHealth'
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

/** "Settings", also current on the plugin and user pages that belong to it. */
function SettingsNavItem({ collapsed, count, broken }: { collapsed?: boolean; count: number; broken: boolean }) {
  const { t } = useTranslation('ui')
  const { pathname } = useLocation()
  const current = ['/settings', '/plugins', '/users'].some((p) => pathname === p || pathname.startsWith(`${p}/`))
  const label = t('nav.settings')
  const note = t('sidebar.settings_attention', { count, defaultValue: '{{count}} Reparaturen und Updates' })
  const tone = broken ? 'var(--lx-state-down)' : 'var(--lx-state-paused)'
  return (
    <Link
      to="/settings"
      title={collapsed ? (count ? `${label} – ${note}` : label) : undefined}
      aria-label={count ? `${label} – ${note}` : collapsed ? label : undefined}
      aria-current={current ? 'page' : undefined}
      className={[baseItemCls, collapsed ? 'justify-center' : '', current ? activeItemCls : inactiveItemCls].join(' ')}
    >
      {/* The count sits on the icon: a badge at the end cut the label off in a narrow sidebar. */}
      <span className="relative shrink-0 flex">
        <Settings size={16} aria-hidden />
        {count > 0 && (
          <span
            className="absolute -top-2 -right-2 min-w-[14px] h-[14px] px-[3px] rounded-full text-[9px] leading-none font-bold tabular-nums flex items-center justify-center"
            style={{ background: tone, color: 'var(--lx-on-accent-text)' }}
            aria-hidden
          >
            {count > 9 ? '9+' : count}
          </span>
        )}
      </span>
      {!collapsed && <span className="truncate">{label}</span>}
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

  // What the former health summary showed is behind the settings entry now:
  // its badge counts open repairs and available updates.
  const systemHealth = useSystemHealth()
  const attention = systemHealth.repairs.length + systemHealth.updates.length
  const broken = systemHealth.repairs.some((r) => r.severity === 'error')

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
      <div
        className="shrink-0 px-2 pb-2 border-t border-[var(--lx-border-soft)] lx-safe-bottom lx-safe-x [--lx-safe-bottom-base:0.5rem] [--lx-safe-x-base:0.5rem]"
        onClick={onClose}
      >
        <div className="pt-3">
          <SectionLabel collapsed={collapsed}>{t('sidebar.section_system')}</SectionLabel>
          <SettingsNavItem collapsed={collapsed} count={attention} broken={broken} />
        </div>
      </div>
    </div>
  )
}
