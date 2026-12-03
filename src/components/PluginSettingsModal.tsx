import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { getPluginSettings, updatePluginSettings } from '../lib/api'
import type { EditableSettingMeta, PluginSettingField } from '../lib/types'
import Dialog from './Dialog'
import SettingsForm from './SettingsForm'
import PluginActionsPanel from './PluginActionsPanel'

// Plugin setting fields share the generic form's metadata shape; map key→field.
// Action fields are buttons, not values — they are rendered by PluginActionsPanel.
function toMeta(f: PluginSettingField): EditableSettingMeta {
  return {
    field: f.key,
    label: f.label,
    kind: (f.kind === 'action' || f.kind === 'secret' ? 'str' : f.kind) as EditableSettingMeta['kind'],
    options: f.options,
    category: f.category,
    description: f.description,
    sensitive: f.kind === 'secret',
  }
}

export default function PluginSettingsModal({
  pluginId,
  pluginName,
  onClose,
}: {
  pluginId: string
  pluginName: string
  onClose: () => void
}) {
  const { t } = useTranslation('ui')
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['plugin-settings', pluginId],
    queryFn: () => getPluginSettings(pluginId),
  })

  const valueFields = data ? data.schema.filter((f) => f.kind !== 'action') : []
  const actionFields = data ? data.schema.filter((f) => f.kind === 'action') : []
  const metas = valueFields.map(toMeta)
  const config: Record<string, unknown> = Object.fromEntries(
    valueFields.map((f) => [f.key, data?.values[f.key] ?? f.default ?? '']),
  )

  return (
    <Dialog
      title={t('plugin_settings.title', { name: pluginName })}
      subtitle={
        <>
          {t('plugin_settings.subtitle')} <span className="lx-mono">{pluginId}</span>
        </>
      }
      onClose={onClose}
      size="lg"
      divided
    >
      {isLoading && (
        <div className="flex justify-center py-8">
          <div className="lx-spinner" role="status" aria-label={t('common.loading')} />
        </div>
      )}

      {data && data.schema.length === 0 && (
        <p className="text-sm text-[var(--lx-text-muted)] py-4 text-center">{t('plugin_settings.none')}</p>
      )}

      {data && valueFields.length > 0 && (
        <SettingsForm
          metas={metas}
          config={config}
          submitFn={(updates) => updatePluginSettings(pluginId, updates)}
          onSaved={() => void qc.invalidateQueries({ queryKey: ['plugin-settings', pluginId] })}
        />
      )}

      {data && <PluginActionsPanel pluginId={pluginId} actions={actionFields} />}
    </Dialog>
  )
}
