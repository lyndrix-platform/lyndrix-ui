import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { apiFetch } from './api'
import { can, useAccess } from './access'
import { collectRepairs, collectUpdates, type HealthSnapshot, type SystemSnapshot } from './systemHealth'
import type { PluginOut } from './types'

/** Repairs and updates are for whoever can act on them: plugin managers and admins. */
export function useSystemHealth() {
  const { data: access } = useAccess()
  const allowed = can(access, 'feature:plugins.manage') || can(access, 'admin:read')

  // Same query keys as the rest of the shell, so nothing is fetched twice.
  const plugins = useQuery({
    queryKey: ['plugins'],
    queryFn: () => apiFetch<{ plugins: PluginOut[] }>('/api/plugins').then((r) => r.plugins),
    enabled: allowed,
  })
  const health = useQuery({
    queryKey: ['health'],
    queryFn: () => apiFetch<HealthSnapshot>('/api/health'),
    refetchInterval: 30_000,
    enabled: allowed,
  })
  const system = useQuery({
    queryKey: ['system-info'],
    queryFn: () => apiFetch<SystemSnapshot>('/api/system/info'),
    refetchInterval: 30_000,
    enabled: allowed,
  })

  const repairs = useMemo(
    () => (allowed ? collectRepairs({ plugins: plugins.data, health: health.data, system: system.data }) : []),
    [allowed, plugins.data, health.data, system.data],
  )
  const updates = useMemo(() => (allowed ? collectUpdates(plugins.data) : []), [allowed, plugins.data])

  return {
    allowed,
    repairs,
    updates,
    plugins: plugins.data,
    // Without the plugin list nothing can be said; a count of 0 would claim all is well.
    // Repairs need all three sources, updates only the plugin list.
    loading: allowed && (plugins.isLoading || health.isLoading || system.isLoading),
    failed: allowed && (plugins.isError || health.isError || system.isError),
    updatesLoading: allowed && plugins.isLoading,
    // A failed refetch keeps the list it already had.
    updatesFailed: allowed && plugins.isError && !plugins.data,
  }
}
