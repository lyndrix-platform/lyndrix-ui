import { useQuery } from '@tanstack/react-query'
import { apiFetch } from './api'
import type { SystemConfigOut, EditableSettingMeta } from './types'

/** The core's runtime configuration with its editable-settings metadata. */
export function useSystemConfig() {
  const { data, isPending, isError, error } = useQuery({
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
    /** Forms take their first values on mount: render them only when this is false. */
    isPending,
    /** True only when there is nothing to show: a failed refetch keeps the form and its input. */
    isError: isError && !data,
    error,
    config: data?.config ?? {},
    envLocked: data?.envLocked ?? [],
    editableSettings: data?.editableSettings ?? [],
  }
}
