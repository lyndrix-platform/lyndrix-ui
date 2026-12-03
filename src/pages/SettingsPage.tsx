import PageHeader from '../components/PageHeader'
import { Suspense } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, Lock } from 'lucide-react'
import { apiFetch } from '../lib/api'
import type { SystemConfigOut, EditableSettingMeta } from '../lib/types'
import { SETTINGS_SECTIONS } from './settings/registry'
import { SettingsTileGrid, SettingsRail } from './settings/SettingsNav'
import { useIsDesktop } from '../lib/useIsDesktop'
import { useAccess, can } from '../lib/access'

function SectionSkeleton() {
  return (
    <div className="flex flex-col gap-4 animate-pulse">
      {[1, 2].map((i) => (
        <div
          key={i}
          className="h-40 rounded-lg bg-[var(--lx-surface)] border border-[var(--lx-border-soft)]"
        />
      ))}
    </div>
  )
}

export default function SettingsPage() {
  const { t } = useTranslation('ui')
  const [searchParams, setSearchParams] = useSearchParams()
  const activeId = searchParams.get('section')
  const isDesktop = useIsDesktop()
  const { data: access } = useAccess()
  // Pure-administration sections 403 for non-admins server-side — drop them
  // from the nav/overview entirely rather than showing a section that errors.
  const visibleSections = SETTINGS_SECTIONS.filter(
    (s) => !s.permission || can(access, s.permission),
  )

  const { data: configData } = useQuery({
    queryKey: ['system-config'],
    queryFn: () =>
      apiFetch<SystemConfigOut>('/api/system/config').then((r) => ({
        config: r.config,
        envLocked: (r.config?.env_locked as string[] | undefined) ?? [],
        editableSettings:
          (r.config?.editable_settings as EditableSettingMeta[] | undefined) ?? [],
      })),
  })

  const config = configData?.config ?? {}
  const envLocked = configData?.envLocked ?? []
  const editableSettings = configData?.editableSettings ?? []

  const activeDef = activeId ? visibleSections.find((s) => s.id === activeId) ?? null : null
  const ActiveComponent = activeDef?.component

  function selectSection(id: string) {
    setSearchParams({ section: id })
  }
  function back() {
    setSearchParams({})
  }

  const overviewHeader = (
    <PageHeader
      title={t('settings.title')}
      subtitle={t('settings.subtitle')}
      actions={
        envLocked.length > 0 && (
          // The explanation is on the page, not only in a tooltip.
          <p className="flex items-start gap-2 text-xs text-[var(--lx-text)] bg-lx-warning/10 border border-lx-warning/30 px-3 py-2 rounded-md sm:max-w-sm">
            <Lock size={13} className="mt-0.5 shrink-0 text-[var(--lx-warning-text)]" aria-hidden />
            <span>
              <span className="font-semibold">{t('settings.env_global_warning', { count: envLocked.length })}</span>
              <span className="block text-[var(--lx-text-muted)] mt-0.5">{t('settings.env_global_hint')}</span>
            </span>
          </p>
        )
      }
    />
  )

  const sectionBody = ActiveComponent && (
    <Suspense fallback={<SectionSkeleton />}>
      <ActiveComponent config={config} envLocked={envLocked} editableSettings={editableSettings} />
    </Suspense>
  )

  // ── Mobile ────────────────────────────────────────────────────────────────
  if (!isDesktop) {
    if (!activeDef) {
      return (
        <div className="max-w-5xl mx-auto px-4 py-6">
          {overviewHeader}
          <SettingsTileGrid sections={visibleSections} onSelect={selectSection} />
        </div>
      )
    }
    return (
      <div className="max-w-5xl mx-auto px-4 py-6">
        <button
          onClick={back}
          type="button"
          className="lx-btn lx-btn--ghost lx-btn--sm mb-4 -ml-2"
        >
          <ChevronLeft size={16} aria-hidden /> {t('settings.back')}
        </button>
        {/* Mobile keeps the section header — it's the only place the name appears */}
        <div className="mb-5 flex items-center gap-3">
          <span className="grid place-items-center w-9 h-9 rounded-lg bg-[var(--lx-elevated)] text-[var(--lx-accent)]">
            <activeDef.Icon size={18} aria-hidden />
          </span>
          <h1 className="text-lg font-semibold text-[var(--lx-text)] tracking-tight">
            {t(activeDef.labelKey)}
          </h1>
        </div>
        {sectionBody}
      </div>
    )
  }

  // ── Desktop overview (tile grid) ──────────────────────────────────────────
  if (!activeDef) {
    return (
      <div className="max-w-6xl mx-auto px-6 py-8 md:px-8">
        {overviewHeader}
        <SettingsTileGrid sections={visibleSections} onSelect={selectSection} />
      </div>
    )
  }

  // ── Desktop split-view — no section title on the right, rail shows active ──
  return (
    // Same width as the overview: choosing a section must not shift the header.
    <div className="max-w-6xl mx-auto px-6 py-8 md:px-8">
      {overviewHeader}
      <div className="grid grid-cols-[260px_1fr] gap-6 items-start">
        <div className="lx-card p-3 sticky top-6">
          <SettingsRail sections={visibleSections} activeId={activeId} onSelect={selectSection} />
        </div>
        <div className="min-w-0">
          {sectionBody}
        </div>
      </div>
    </div>
  )
}
