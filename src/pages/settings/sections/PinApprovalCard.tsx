import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { SlidersHorizontal } from 'lucide-react'
import PluginSettingsModal from '../../../components/PluginSettingsModal'
import { apiFetch } from '../../../lib/api'
import { can, useAccess } from '../../../lib/access'
import { pluginStatusLabel } from '../../../lib/pluginStatus'
import type { PluginOut } from '../../../lib/types'
import { Card, SectionTitle } from '../shared'

const PIN_PLUGIN = 'lyndrix.plugin.pin_approval'

/** Shown only when the plugin is installed; its settings are its own schema. */
export default function PinApprovalCard() {
  const { t } = useTranslation('ui')
  const { data: access } = useAccess()
  const [open, setOpen] = useState(false)
  const { data: plugins } = useQuery({
    queryKey: ['plugins'],
    queryFn: () => apiFetch<{ plugins: PluginOut[] }>('/api/plugins').then((r) => r.plugins),
  })
  const plugin = plugins?.find((p) => p.id === PIN_PLUGIN)
  if (!plugin || !can(access, 'feature:plugins.manage')) return null
  const configurable = plugin.is_active && (plugin.settings_schema?.length ?? 0) > 0

  return (
    <Card>
      <SectionTitle>{t('security.pin_title', { defaultValue: 'Freigaben (PIN)' })}</SectionTitle>
      <p className="text-sm text-[var(--lx-text-muted)] mb-3">
        {configurable
          ? t('security.pin_desc', { defaultValue: 'Zeitlich begrenzte Freigaben per PIN: Verfahren, Entsperren und Not-Aus.' })
          : t('security.pin_inactive', {
              status: pluginStatusLabel(t, plugin.status),
              defaultValue: 'Das Plugin ist installiert, aber nicht einstellbar (Status: {{status}}).',
            })}
      </p>
      {configurable && (
        <button type="button" onClick={() => setOpen(true)} className="lx-btn lx-btn--secondary lx-btn--sm">
          <SlidersHorizontal size={14} aria-hidden />
          {t('security.pin_open', { defaultValue: 'PIN-Einstellungen' })}
        </button>
      )}
      {open && <PluginSettingsModal pluginId={plugin.id} pluginName={plugin.name} onClose={() => setOpen(false)} />}
    </Card>
  )
}
