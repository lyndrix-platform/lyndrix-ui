import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { AlertTriangle, CheckCircle2, ChevronRight, XCircle } from 'lucide-react'
import { ErrorBlock, LoadingBlock } from '../../../components/PageState'
import { pluginStatusLabel } from '../../../lib/pluginStatus'
import type { Repair } from '../../../lib/systemHealth'
import { useSystemHealth } from '../../../lib/useSystemHealth'
import { Card, SectionTitle } from '../shared'

function describe(t: TFunction, r: Repair): { title: string; action: string; to: string } {
  const toPlugins = (name: string) => `/plugins?q=${encodeURIComponent(name)}`
  switch (r.kind) {
    case 'plugin_fault':
      return {
        title: t('repairs.plugin_fault', { name: r.name, status: pluginStatusLabel(t, r.status), defaultValue: '{{name}}: {{status}}' }),
        action: t('repairs.open_plugin', { defaultValue: 'In der Plugin-Verwaltung ansehen' }),
        to: toPlugins(r.name),
      }
    case 'plugin_health':
      return {
        title: t('repairs.plugin_health', { name: r.name, defaultValue: '{{name}} meldet ein Problem' }),
        action: t('repairs.open_plugin', { defaultValue: 'In der Plugin-Verwaltung ansehen' }),
        to: toPlugins(r.name),
      }
    case 'vault':
      return {
        title: t('repairs.vault', { defaultValue: 'Vault ist nicht verbunden' }),
        action: t('repairs.open_info', { defaultValue: 'Systemzustand ansehen' }),
        to: '/settings?section=info',
      }
    case 'database':
      return {
        title: t('repairs.database', { defaultValue: 'Die Datenbank ist nicht verbunden' }),
        action: t('repairs.open_info', { defaultValue: 'Systemzustand ansehen' }),
        to: '/settings?section=info',
      }
    case 'not_ready':
      return {
        title: t('repairs.not_ready', { defaultValue: 'Diese Instanz ist nicht bereit' }),
        action: t('repairs.open_info', { defaultValue: 'Systemzustand ansehen' }),
        to: '/settings?section=info',
      }
    case 'degraded':
      return {
        title: t('repairs.degraded', { defaultValue: 'Die Plattform läuft eingeschränkt' }),
        action: t('repairs.open_info', { defaultValue: 'Systemzustand ansehen' }),
        to: '/settings?section=info',
      }
  }
}

export default function RepairsSection() {
  const { t } = useTranslation('ui')
  const { repairs, loading, failed } = useSystemHealth()

  return (
    <Card>
      <SectionTitle>{t('settings.repairs', { defaultValue: 'Reparaturen' })}</SectionTitle>
      {loading ? (
        <LoadingBlock />
      ) : failed ? (
        <ErrorBlock compact title={t('settings.state_unknown', { defaultValue: 'Zustand gerade nicht abrufbar' })} />
      ) : repairs.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-[var(--lx-text-muted)]">
          <CheckCircle2 size={16} className="text-[var(--lx-state-up)]" aria-hidden />
          {t('settings.repairs_none', { defaultValue: 'Keine Probleme erkannt' })}
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-[var(--lx-border-soft)]">
          {repairs.map((r) => {
            const info = describe(t, r)
            const Icon = r.severity === 'error' ? XCircle : AlertTriangle
            return (
              <li key={r.id}>
                <Link to={info.to} className="flex items-start gap-3 py-3 rounded-md hover:bg-[var(--lx-elevated)] -mx-2 px-2">
                  <Icon
                    size={18}
                    className="mt-0.5 shrink-0"
                    style={{ color: r.severity === 'error' ? 'var(--lx-state-down)' : 'var(--lx-warning-text)' }}
                    aria-label={r.severity === 'error'
                      ? t('repairs.severity_error', { defaultValue: 'Fehler' })
                      : t('repairs.severity_warning', { defaultValue: 'Warnung' })}
                    role="img"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-[var(--lx-text)]">{info.title}</span>
                    {r.detail && <span className="block text-xs text-[var(--lx-text-muted)] mt-0.5 break-words">{r.detail}</span>}
                    <span className="block text-xs text-[var(--lx-accent)] mt-1">{info.action}</span>
                  </span>
                  <ChevronRight size={16} className="mt-0.5 shrink-0 text-[var(--lx-text-muted)]" aria-hidden />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
