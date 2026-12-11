// What the settings hub calls "Repairs" and "Updates". Pure rules over data the
// core already serves (GET /api/plugins, /api/health, /api/system/info), so the
// hub needs no endpoint of its own.
import { isFaultStatus } from './pluginStatus'
import type { PluginOut } from './types'

export interface HealthSnapshot {
  ready?: boolean
  /** Names of core dependencies that are away; an empty list when all is well. */
  degraded?: string[] | boolean
  readiness_reasons?: string[]
  /** PluginHealthStatus of the core: the reason, if any, sits in `details`. */
  plugins?: Record<string, { status?: string; details?: Record<string, unknown> | null }>
}

export interface SystemSnapshot {
  vault_connected?: boolean
  db_connected?: boolean | null
}

export type RepairSeverity = 'error' | 'warning'

export type Repair =
  | { id: string; severity: RepairSeverity; kind: 'plugin_fault'; name: string; pluginId: string; status: string; detail?: string }
  | { id: string; severity: RepairSeverity; kind: 'plugin_health'; name: string; pluginId: string; status: string; detail?: string }
  | { id: string; severity: RepairSeverity; kind: 'vault' | 'database'; detail?: undefined }
  | { id: string; severity: RepairSeverity; kind: 'not_ready' | 'degraded'; detail?: string }

const DOWN_HEALTH: Record<string, RepairSeverity> = { error: 'error', down: 'error', unhealthy: 'error', degraded: 'warning' }

/** The readable part of a health report's `details`. */
function healthReason(details: Record<string, unknown> | null | undefined): string | undefined {
  if (!details) return undefined
  for (const key of ['reason', 'error', 'message']) {
    const value = details[key]
    if (typeof value === 'string' && value) return value
  }
  const unreachable = details.unreachable
  if (unreachable && typeof unreachable === 'object') {
    const names = Object.keys(unreachable)
    if (names.length) return `unreachable: ${names.join(', ')}`
  }
  return undefined
}

/** Problems somebody should do something about, errors first. */
export function collectRepairs(input: {
  plugins?: PluginOut[]
  health?: HealthSnapshot
  system?: SystemSnapshot
}): Repair[] {
  const { plugins = [], health, system } = input
  const repairs: Repair[] = []

  if (system?.vault_connected === false) repairs.push({ id: 'vault', severity: 'error', kind: 'vault' })
  if (system?.db_connected === false) repairs.push({ id: 'database', severity: 'error', kind: 'database' })

  const reasons = (health?.readiness_reasons ?? []).join(', ') || undefined
  if (health?.ready === false) {
    repairs.push({ id: 'not-ready', severity: 'error', kind: 'not_ready', detail: reasons })
  } else if (!repairs.length) {
    // A named cause (vault, database) already says more than "degraded".
    const away = Array.isArray(health?.degraded) ? health.degraded : []
    if (health?.degraded === true || away.length) {
      repairs.push({ id: 'degraded', severity: 'warning', kind: 'degraded', detail: away.join(', ') || reasons })
    }
  }

  for (const p of plugins) {
    if (isFaultStatus(p.status)) {
      repairs.push({
        id: `fault:${p.id}`,
        // Every fault status means the plugin is not running.
        severity: 'error',
        kind: 'plugin_fault',
        name: p.name,
        pluginId: p.id,
        status: p.status,
        detail: p.error_message ?? undefined,
      })
      continue
    }
    // A plugin that loaded fine but reports trouble itself. One that is switched
    // off is not a fault, whatever an old health result says.
    const report = p.is_active ? health?.plugins?.[p.id] : undefined
    const severity = report?.status ? DOWN_HEALTH[report.status] : undefined
    if (severity) {
      repairs.push({
        id: `health:${p.id}`,
        severity,
        kind: 'plugin_health',
        name: p.name,
        pluginId: p.id,
        status: report!.status!,
        detail: healthReason(report!.details),
      })
    } else if (p.is_active && p.runtime?.phase === 'degraded') {
      repairs.push({
        id: `runtime:${p.id}`,
        severity: 'warning',
        kind: 'plugin_health',
        name: p.name,
        pluginId: p.id,
        status: 'degraded',
        detail: p.runtime.message ?? undefined,
      })
    }
  }

  return repairs.sort((a, b) => Number(a.severity === 'warning') - Number(b.severity === 'warning'))
}

/** Plugins with a newer release than the loaded one (same rule as "update all"). */
export function collectUpdates(plugins: PluginOut[] | undefined): PluginOut[] {
  return (plugins ?? []).filter((p) => p.type === 'PLUGIN' && p.update_available && p.latest_version)
}
