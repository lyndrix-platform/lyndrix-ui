import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CheckCircle2, ChevronRight, ArrowUpCircle } from 'lucide-react'
import PluginOperationsBar from '../../../components/PluginOperationsBar'
import UpdateAllButton from '../../../components/UpdateAllButton'
import { ErrorBlock, LoadingBlock } from '../../../components/PageState'
import { can, useAccess } from '../../../lib/access'
import { useSystemHealth } from '../../../lib/useSystemHealth'
import { Card, SectionTitle } from '../shared'

export default function UpdatesSection() {
  const { t } = useTranslation('ui')
  const { data: access } = useAccess()
  const manage = can(access, 'feature:plugins.manage')
  // The operations list needs admin:read, starting upgrades admin:write.
  const operations = manage && can(access, 'admin:read')
  const upgrade = manage && can(access, 'admin:write')
  const { updates, updatesLoading: loading, updatesFailed: failed } = useSystemHealth()

  return (
    <div className="flex flex-col gap-4">
      {/* Install/upgrade progress of the cluster */}
      {operations && <PluginOperationsBar />}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <SectionTitle>{t('settings.updates', { defaultValue: 'Updates' })}</SectionTitle>
          {upgrade && <UpdateAllButton />}
        </div>
        {loading ? (
          <LoadingBlock />
        ) : failed ? (
          <ErrorBlock compact title={t('settings.state_unknown', { defaultValue: 'Zustand gerade nicht abrufbar' })} />
        ) : updates.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-[var(--lx-text-muted)]">
            <CheckCircle2 size={16} className="text-[var(--lx-state-up)]" aria-hidden />
            {t('settings.updates_none', { defaultValue: 'Plugins sind aktuell' })}
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-[var(--lx-border-soft)]">
            {updates.map((p) => {
              const row = (
                <>
                  <ArrowUpCircle size={18} className="shrink-0 text-[var(--lx-accent)]" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-[var(--lx-text)] truncate">{p.name}</span>
                    <span className="block text-xs text-[var(--lx-text-muted)] lx-mono">
                      {p.version} → {p.latest_version}
                    </span>
                  </span>
                </>
              )
              return (
                <li key={p.id}>
                  {manage ? (
                    <Link
                      to={`/plugins?q=${encodeURIComponent(p.name)}`}
                      className="flex items-center gap-3 py-3 -mx-2 px-2 rounded-md hover:bg-[var(--lx-elevated)]"
                    >
                      {row}
                      <ChevronRight size={16} className="shrink-0 text-[var(--lx-text-muted)]" aria-hidden />
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 py-3">{row}</div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        <p className="text-xs text-[var(--lx-text-muted)] mt-4">
          {t('settings.updates_scope', { defaultValue: 'Gezeigt werden Plugin-Updates. Die laufenden Versionen von Core und Oberfläche stehen unter System Info.' })}
        </p>
      </Card>
    </div>
  )
}
