import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronRight, ArrowUpCircle, Wrench } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { HubGroup } from './hub'

function Row({
  to,
  Icon,
  title,
  description,
  count,
  tone,
}: {
  to: string
  Icon: LucideIcon
  title: string
  description: string
  count?: number
  tone?: 'down' | 'paused'
}) {
  return (
    <li>
      <Link
        to={to}
        className="flex items-center gap-3 sm:gap-4 px-4 py-3 min-h-[64px] transition-colors hover:bg-[var(--lx-elevated)]"
      >
        <span className="grid place-items-center w-10 h-10 shrink-0 rounded-full bg-[var(--lx-elevated)] text-[var(--lx-accent)]">
          <Icon size={20} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-[var(--lx-text)]">{title}</span>
          <span className="block text-xs text-[var(--lx-text-muted)] mt-0.5">{description}</span>
        </span>
        {count !== undefined && count > 0 && (
          <span className={`lx-badge ${tone === 'down' ? 'lx-badge--down' : 'lx-badge--paused'} tabular-nums`}>
            {count}
          </span>
        )}
        <ChevronRight size={16} className="shrink-0 text-[var(--lx-text-muted)]" aria-hidden />
      </Link>
    </li>
  )
}

const listCls = 'lx-card overflow-hidden divide-y divide-[var(--lx-border-soft)]'

/** Repairs and updates, above everything else: what needs a decision today. */
export function SettingsAttention({
  repairs,
  updates,
  errors,
  loading,
  failed,
  updatesLoading,
  updatesFailed,
}: {
  repairs: number
  updates: number
  /** Repairs of severity "error" — they colour the badge red. */
  errors: number
  /** For repairs, which draw on more sources than the updates. */
  loading: boolean
  failed: boolean
  updatesLoading: boolean
  updatesFailed: boolean
}) {
  const { t } = useTranslation('ui')
  const unknown = (isFailed: boolean, isLoading: boolean) =>
    isFailed
      ? t('settings.state_unknown', { defaultValue: 'Zustand gerade nicht abrufbar' })
      : isLoading
        ? t('settings.state_loading', { defaultValue: 'Wird geprüft …' })
        : null
  return (
    <ul className={`${listCls} mb-6`}>
      <Row
        to="/settings?section=repairs"
        Icon={Wrench}
        title={t('settings.repairs', { defaultValue: 'Reparaturen' })}
        description={repairs > 0
          ? t('settings.repairs_open', { count: repairs, defaultValue: '{{count}} offen' })
          : unknown(failed, loading) ?? t('settings.repairs_none', { defaultValue: 'Keine Probleme erkannt' })}
        count={repairs}
        tone={errors > 0 ? 'down' : 'paused'}
      />
      <Row
        to="/settings?section=updates"
        Icon={ArrowUpCircle}
        title={t('settings.updates', { defaultValue: 'Updates' })}
        description={updates > 0
          ? t('settings.updates_open', { count: updates, defaultValue: '{{count}} verfügbar' })
          : unknown(updatesFailed, updatesLoading) ?? t('settings.updates_none', { defaultValue: 'Plugins sind aktuell' })}
        count={updates}
        tone="paused"
      />
    </ul>
  )
}

/** The overview: one list per group, each row says what is behind it. */
export function SettingsHubList({ groups }: { groups: HubGroup[] }) {
  const { t } = useTranslation('ui')
  return (
    <div className="grid gap-6 lg:grid-cols-2 items-start">
      {groups.map((g) => (
        <section key={g.id} aria-labelledby={`settings-group-${g.id}`}>
          <h2 id={`settings-group-${g.id}`} className="lx-section-title mb-2">
            {t(g.title[0], { defaultValue: g.title[1] })}
          </h2>
          <ul className={listCls}>
            {g.items.map((item) => (
              <Row
                key={item.id}
                to={item.to}
                Icon={item.Icon}
                title={t(item.label[0], { defaultValue: item.label[1] })}
                description={t(item.description[0], { defaultValue: item.description[1] })}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

/** Compact list beside an open section (desktop). */
export function SettingsRail({ groups, activeId }: { groups: HubGroup[]; activeId: string | null }) {
  const { t } = useTranslation('ui')
  return (
    <nav className="flex flex-col gap-3" aria-label={t('settings.title')}>
      {groups.map((g) => (
        <div key={g.id} className="flex flex-col gap-0.5">
          <p className="px-3 text-2xs font-semibold text-[var(--lx-text-muted)]">
            {t(g.title[0], { defaultValue: g.title[1] })}
          </p>
          {g.items.map((item) => {
            const active = item.id === activeId
            return (
              <Link
                key={item.id}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-colors border ${
                  active
                    ? 'bg-[var(--lx-elevated)] text-[var(--lx-text)] border-[var(--lx-border)]'
                    : 'text-[var(--lx-text-muted)] hover:bg-[var(--lx-surface)] border-transparent'
                }`}
              >
                <item.Icon size={17} className={active ? 'text-[var(--lx-accent)]' : ''} aria-hidden />
                <span className="text-sm font-medium">{t(item.label[0], { defaultValue: item.label[1] })}</span>
              </Link>
            )
          })}
        </div>
      ))}
    </nav>
  )
}
