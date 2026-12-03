import { useTranslation } from 'react-i18next'
import type { SettingsSectionDef } from './registry'

export function SettingsTileGrid({
  sections,
  onSelect,
}: {
  sections: SettingsSectionDef[]
  onSelect: (id: string) => void
}) {
  const { t } = useTranslation('ui')
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
      {sections.map((s) => (
        <button
          key={s.id}
          type="button"
          onClick={() => onSelect(s.id)}
          className="lx-card lx-card-hover p-5 sm:p-6 flex flex-col items-center justify-center gap-3 text-center min-h-[104px] sm:min-h-[128px]"
        >
          <span className="grid place-items-center text-[var(--lx-accent)]">
            <s.Icon size={32} strokeWidth={1.75} aria-hidden />
          </span>
          <span className="text-sm font-medium text-[var(--lx-text)]">{t(s.labelKey)}</span>
        </button>
      ))}
    </div>
  )
}

export function SettingsRail({
  sections,
  activeId,
  onSelect,
}: {
  sections: SettingsSectionDef[]
  activeId: string | null
  onSelect: (id: string) => void
}) {
  const { t } = useTranslation('ui')
  return (
    <nav className="flex flex-col gap-1.5" aria-label={t('settings.title')}>
      {sections.map((s) => {
        const active = s.id === activeId
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onSelect(s.id)}
            aria-current={active ? 'page' : undefined}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors border ${
              active
                ? 'bg-[var(--lx-elevated)] text-[var(--lx-text)] border-[var(--lx-border)]'
                : 'text-[var(--lx-text-muted)] hover:bg-[var(--lx-surface)] border-transparent'
            }`}
          >
            <s.Icon size={18} className={active ? 'text-[var(--lx-accent)]' : ''} aria-hidden />
            <span className="text-sm font-medium">{t(s.labelKey)}</span>
          </button>
        )
      })}
    </nav>
  )
}
