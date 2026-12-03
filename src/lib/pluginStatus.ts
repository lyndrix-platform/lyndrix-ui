// One reading of a plugin's lifecycle status for every place that shows it
// (dashboard tiles, sidebar health, plugin management). Before this each view
// kept its own list, so a `degraded` plugin was red on the dashboard and grey
// on the plugins page.
import type { PluginOut } from './types'

/** Statuses the plugin manager uses for a module that did not come up cleanly. */
const FAULT_STATUSES = new Set(['error', 'failed', 'degraded', 'blocked'])
const BUSY_STATUSES = new Set(['loading', 'installing', 'upgrading'])

export type StatusTone = 'up' | 'down' | 'paused' | 'muted'

export function isFaultStatus(status: string | undefined): boolean {
  return !!status && FAULT_STATUSES.has(status)
}

export function pluginStatusTone(status: string): StatusTone {
  if (status === 'active') return 'up'
  if (FAULT_STATUSES.has(status)) return 'down'
  if (BUSY_STATUSES.has(status)) return 'paused'
  return 'muted'
}

export const STATUS_TONE_COLOR: Record<StatusTone, string> = {
  up: 'var(--lx-state-up)',
  down: 'var(--lx-state-down)',
  paused: 'var(--lx-state-paused)',
  muted: 'var(--lx-text-muted)',
}

/** German fallbacks until the catalog carries the newer keys (see lyndrix-core). */
const STATUS_FALLBACK: Record<string, string> = {
  error: 'Fehler',
  degraded: 'Eingeschränkt',
  blocked: 'Blockiert',
}

/** Translated label for a status; an unknown one falls back to the raw value. */
export function pluginStatusLabel(
  t: (key: string, opts?: Record<string, unknown>) => string,
  status: string,
): string {
  return t(`plugins_page.status_${status}`, { defaultValue: STATUS_FALLBACK[status] ?? status })
}

/** Enabled and not reporting a fault — what "up" means in a health summary. */
export function isPluginUp(p: PluginOut): boolean {
  return p.is_active && !isFaultStatus(p.status)
}
