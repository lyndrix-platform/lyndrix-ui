import { useQuery } from '@tanstack/react-query'
import { apiFetch } from './api'
import type { SystemConfigOut, EditableSettingMeta } from './types'

/** The core's runtime configuration with its editable-settings metadata. */
export function useSystemConfig() {
  const { data } = useQuery({
    queryKey: ['system-config'],
    queryFn: () =>
      apiFetch<SystemConfigOut>('/api/system/config').then((r) => ({
        config: r.config,
        envLocked: (r.config?.env_locked as string[] | undefined) ?? [],
        editableSettings:
          (r.config?.editable_settings as EditableSettingMeta[] | undefined) ?? [],
      })),
  })
  return {
    config: data?.config ?? {},
    envLocked: data?.envLocked ?? [],
    editableSettings: data?.editableSettings ?? [],
  }
}
