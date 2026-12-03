import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, ExternalLink, Puzzle } from 'lucide-react'
import { getPluginIcon } from '../../lib/icons'
import { useAccess, can, pluginVisible } from '../../lib/access'
import { useGlassConfig } from '../../lib/glassConfig'
import GlassSurface from '../GlassSurface'
import { isFaultStatus, pluginStatusLabel } from '../../lib/pluginStatus'
import type { PluginOut } from '../../lib/types'

const CORE_URL = import.meta.env.VITE_CORE_URL ?? 'http://localhost:8081'

interface Props {
  plugins: PluginOut[]
}

function hasReactUI(p: PluginOut): boolean {
  // Only a sidebar-visible route makes an "app" tile; settings-only React UIs
  // (External Services) are reached through the gear / the plugins page.
  return p.react_ui && p.react_routes.some((r) => r.sidebar_visible)
}

function StatusBadge({ plugin }: { plugin: PluginOut }) {
  const { t } = useTranslation('ui')

  if (isFaultStatus(plugin.status)) {
    return (
      <span className="lx-badge lx-badge--down" title={plugin.error_message ?? undefined}>
        <span className="lx-dot" />
        {pluginStatusLabel(t, plugin.status)}
      </span>
    )
  }
  if (!plugin.is_active) {
    return (
      <span className="lx-badge lx-badge--muted">
        <span className="lx-dot" />
        {t('plugins_page.status_inactive')}
      </span>
    )
  }
  return (
    <span className="lx-badge lx-badge--up">
      <span className="lx-dot" />
      {t('plugins_page.status_active')}
    </span>
  )
}

function PluginTile({
  plugin,
  href,
  isExternal,
  dimmed,
}: {
  plugin: PluginOut
  href: string | null
  isExternal: boolean
  dimmed: boolean
}) {
  const Icon = getPluginIcon(plugin.icon)
  const cfg = useGlassConfig()
  const interactive = !!href
  const useGlass = cfg.enabled && cfg.allTiles

  const body = (
    <div className="group/tile relative flex items-center gap-3.5 p-4 h-full">
      <div
        className="w-11 h-11 flex items-center justify-center rounded-lg shrink-0 text-[var(--lx-accent)]"
        style={{ background: 'color-mix(in srgb, var(--lx-accent) 12%, transparent)' }}
      >
        <Icon size={22} aria-hidden />
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[var(--lx-text)] truncate">{plugin.name}</p>
        <div className="flex items-center gap-2 mt-1">
          <StatusBadge plugin={plugin} />
          <span className="lx-mono text-2xs text-[var(--lx-text-muted)]">v{plugin.version}</span>
        </div>
      </div>

      {interactive &&
        (isExternal ? (
          <ExternalLink
            size={16}
            aria-hidden
            className="shrink-0 text-[var(--lx-text-muted)] transition-colors group-hover/tile:text-[var(--lx-accent)]"
          />
        ) : (
          <ArrowRight
            size={16}
            aria-hidden
            className="shrink-0 text-[var(--lx-text-muted)] transition-[color,transform] group-hover/tile:text-[var(--lx-accent)] group-hover/tile:translate-x-0.5"
          />
        ))}
    </div>
  )

  const inner = useGlass ? (
    <GlassSurface
      hover={interactive}
      radius="var(--lx-radius-2xl)"
      className={`h-full ${dimmed ? 'opacity-60' : ''}`}
    >
      {body}
    </GlassSurface>
  ) : (
    <div
      className={[
        'lx-card h-full !rounded-2xl',
        interactive ? 'lx-card-hover cursor-pointer' : '',
        dimmed ? 'opacity-60' : '',
      ].join(' ')}
    >
      {body}
    </div>
  )

  if (!href) return <div className="h-full">{inner}</div>

  if (isExternal) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className="h-full rounded-2xl">
        {inner}
      </a>
    )
  }

  return (
    <Link to={href} className="h-full rounded-2xl">
      {inner}
    </Link>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="lx-eyebrow mb-3">{title}</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">{children}</div>
    </section>
  )
}

/** Nothing to launch. Only someone who can install plugins is sent to the
 *  marketplace; for everyone else "no plugins installed" would be untrue. */
function NoPlugins({ canManage }: { canManage: boolean }) {
  const { t } = useTranslation('ui')
  return (
    <div className="lx-card lx-empty">
      <Puzzle size={28} aria-hidden />
      <p className="text-sm">
        {canManage
          ? t('dashboard.no_plugins')
          : t('dashboard.no_apps_granted', { defaultValue: 'Für dieses Konto sind noch keine Apps freigegeben.' })}
      </p>
      {canManage && (
        <Link to="/plugins" className="lx-btn lx-btn--secondary lx-btn--sm mt-1">
          {t('dashboard.go_to_marketplace')}
        </Link>
      )}
    </div>
  )
}

export default function PluginLaunchpad({ plugins }: Props) {
  const { t } = useTranslation('ui')

  // Identity 2.0: viewers see only the Apps & Tools they are granted; the
  // Core and Services sections are gated behind the admin-sections feature.
  const { data: access } = useAccess()
  const showAdminSections = can(access, 'feature:dashboard.admin_sections')
  const canManage = can(access, 'feature:plugins.manage')

  const core = showAdminSections ? plugins.filter((p) => p.type === 'CORE') : []
  const pluginItems = plugins.filter(
    (p) => p.type === 'PLUGIN' && pluginVisible(access, p.id),
  )

  // Three buckets by UI capability — only rendered when non-empty.
  const apps = pluginItems.filter((p) => hasReactUI(p)) // native React UI with a visible route
  // Legacy (NiceGUI) UIs only — a React plugin whose routes are all hidden
  // (settings-only, e.g. External Services) gets no tile at all.
  const tools = pluginItems.filter((p) => !p.react_ui && !!p.ui_route)
  const services = showAdminSections
    ? pluginItems.filter((p) => !p.react_ui && !p.ui_route) // headless
    : []

  function appHref(p: PluginOut): string {
    const safeId = p.id.replace(/\./g, '-')
    const primary = p.react_routes.find((r) => r.sidebar_visible) ?? p.react_routes[0]
    return `/apps/${safeId}${primary.path}`
  }

  if (pluginItems.length === 0 && core.length === 0) {
    return (
      <NoPlugins canManage={canManage} />
    )
  }

  return (
    <div className="flex flex-col gap-9">
      {/* Core components — informational, never dimmed */}
      {core.length > 0 && (
        <Section title={t('dashboard.section_core', { defaultValue: 'Core' })}>
          {core.map((p) => (
            <PluginTile key={p.id} plugin={p} href={null} isExternal={false} dimmed={false} />
          ))}
        </Section>
      )}

      {/* Apps — plugins with a native React UI */}
      {apps.length > 0 && (
        <Section title={t('dashboard.apps')}>
          {apps.map((p) => (
            <PluginTile
              key={p.id}
              plugin={p}
              href={p.is_active ? appHref(p) : null}
              isExternal={false}
              dimmed={!p.is_active}
            />
          ))}
        </Section>
      )}

      {/* Tools — plugins with a non-React (external/legacy) UI */}
      {tools.length > 0 && (
        <Section title={t('dashboard.section_tools', { defaultValue: 'Tools' })}>
          {tools.map((p) => (
            <PluginTile
              key={p.id}
              plugin={p}
              href={p.is_active && p.ui_route ? `${CORE_URL}${p.ui_route}` : null}
              isExternal={true}
              dimmed={!p.is_active}
            />
          ))}
        </Section>
      )}

      {/* Services — headless plugins with no UI; not dimmed, just shown with status */}
      {services.length > 0 && (
        <Section title={t('dashboard.section_services', { defaultValue: 'Services' })}>
          {services.map((p) => (
            <PluginTile key={p.id} plugin={p} href={null} isExternal={false} dimmed={false} />
          ))}
        </Section>
      )}

      {/* No plugins installed (but core present) */}
      {pluginItems.length === 0 && (
        <NoPlugins canManage={canManage} />
      )}
    </div>
  )
}
