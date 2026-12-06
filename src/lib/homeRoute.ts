// Start page ("home route") resolution.
//
// Where the shell sends a user after login and whenever it needs "home": the
// user's own choice (preference `home.route`), else the system-wide default
// (`home_route` of GET /api/me/access), else the built-in `/dashboard`.
//
// Everything here is pure (inputs in, a path out) so it is cheap to test and
// cannot loop: a candidate is only accepted if it is a same-origin path to a
// page this shell actually serves AND the caller may open it. Anything else
// falls through to the next candidate, and `/dashboard` is the end of the chain.
// The server still enforces access; this only decides where to *navigate*.
import { pluginVisible, routeAllowed, can, type AccessView } from './access'
import type { NavEntryOut, PluginOut } from './types'

/** The built-in dashboard: the end of the fallback chain, always reachable. */
export const DEFAULT_HOME_ROUTE = '/dashboard'

/** Preference key (dotted path in the account preferences document). */
export const HOME_ROUTE_PREF_KEY = 'home.route'

const MAX_ROUTE_LENGTH = 200

/** Home-selectable shell pages besides /dashboard, with the permission each needs. */
const SHELL_PAGES: Record<string, string | null> = {
  '/plugins': 'feature:plugins.manage',
  '/settings': null,
  '/users': 'feature:users.view',
}

/**
 * Syntactic check: a same-origin absolute path. Exactly one leading `/`, no
 * scheme, no `//`, no backslash (browsers treat `/\host` like `//host`), no
 * whitespace or control characters, at most 200 characters.
 */
export function isSafeRoute(value: unknown): value is string {
  if (typeof value !== 'string') return false
  if (value.length === 0 || value.length > MAX_ROUTE_LENGTH) return false
  if (!value.startsWith('/') || value.startsWith('//')) return false
  if (value.includes('//') || value.includes('\\')) return false
  // eslint-disable-next-line no-control-regex
  if (/[\s\u0000-\u001f\u007f-\u009f]/.test(value)) return false
  // Encoded slash/backslash and dot segments: some servers decode them before
  // routing, which would turn a harmless-looking path into another one.
  if (/%(2f|5c)/i.test(value)) return false
  if (value.split('/').some((seg) => seg === '..' || seg === '.')) return false
  return true
}

/** Path part of a route (without query string and hash), trailing slash trimmed. */
export function routePathname(route: string): string {
  const end = route.search(/[?#]/)
  const path = end === -1 ? route : route.slice(0, end)
  return path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path
}

/** URL-safe plugin id, same convention as the `/apps/<id>` plugin routes. */
function safeId(pluginId: string): string {
  return pluginId.replace(/\./g, '-')
}

/** In-shell route of a plugin's React page (mirrors the routes App.tsx mounts). */
export function pluginRoutePath(plugin: Pick<PluginOut, 'id'>, routePathOfPlugin: string): string {
  return `/apps/${safeId(plugin.id)}${routePathOfPlugin}`
}

/** In-shell route of an embedded (`iframe`) nav entry; mirrors lib/nav.ts. */
function embeddedEntryRoute(entry: NavEntryOut): string {
  return `/ext/${safeId(entry.plugin_id)}/${encodeURIComponent(entry.id)}`
}

/** What a candidate is checked against. Missing lists mean "unknown": such a
 *  candidate is rejected rather than trusted. */
export interface HomeContext {
  access: AccessView | undefined
  plugins: PluginOut[] | undefined
  navEntries: NavEntryOut[] | undefined
}

/** True when the shell would let this user open `route` without bouncing. */
export function isRouteOpenable(route: string, ctx: HomeContext): boolean {
  if (!isSafeRoute(route)) return false
  const path = routePathname(route)

  if (path === DEFAULT_HOME_ROUTE) return true

  if (path in SHELL_PAGES) {
    const perm = SHELL_PAGES[path]
    return perm === null || can(ctx.access, perm)
  }

  if (path.startsWith('/apps/')) {
    for (const plugin of ctx.plugins ?? []) {
      if (!plugin.react_ui || !plugin.is_active) continue
      const hit = plugin.react_routes.find((r) => routePathname(pluginRoutePath(plugin, r.path)) === path)
      if (hit) {
        return pluginVisible(ctx.access, plugin.id) && routeAllowed(ctx.access, plugin.id, hit.path)
      }
    }
    return false
  }

  if (path.startsWith('/ext/')) {
    // The core already filters /api/nav by the caller's grant.
    return (ctx.navEntries ?? []).some(
      (e) => e.open_mode === 'iframe' && routePathname(embeddedEntryRoute(e)) === path,
    )
  }

  // Anything else (`/`, `/login`, unknown paths that would bounce through the
  // root redirect) is not a valid start page — accepting it could loop.
  return false
}

export interface HomeCandidates {
  /** `home.route` from the account preferences, if any. */
  preference?: unknown
  /** `home_route` from GET /api/me/access, if any. */
  systemDefault?: unknown
}

/** The first accepted candidate in the order preference → system → /dashboard. */
export function resolveHomeRoute(candidates: HomeCandidates, ctx: HomeContext): string {
  for (const c of [candidates.preference, candidates.systemDefault]) {
    if (isSafeRoute(c) && isRouteOpenable(c, ctx)) return c
  }
  return DEFAULT_HOME_ROUTE
}

/** Whether resolving these candidates needs the plugin list / nav entries. */
export function candidatesNeed(candidates: HomeCandidates): { plugins: boolean; nav: boolean } {
  const list = [candidates.preference, candidates.systemDefault].filter(isSafeRoute)
  return {
    plugins: list.some((c) => routePathname(c).startsWith('/apps/')),
    nav: list.some((c) => routePathname(c).startsWith('/ext/')),
  }
}

/**
 * Where a permission bounce goes. From the home route itself it must be
 * `/dashboard`, otherwise bounce → home → bounce would loop. `/dashboard` has no
 * permission gate, so it is always a valid landing.
 */
export function bounceTarget(currentPath: string, home: string): string {
  return routePathname(currentPath) === routePathname(home) ? DEFAULT_HOME_ROUTE : home
}

/** Read `home.route` from a preferences document (tolerates the wrapped shape). */
export function readHomePreference(doc: unknown): string | undefined {
  const root = doc as { home?: { route?: unknown }; preferences?: { home?: { route?: unknown } } } | null | undefined
  const v = root?.home?.route ?? root?.preferences?.home?.route
  return typeof v === 'string' ? v : undefined
}

export interface HomeOption {
  route: string
  /** Plugin name plus the route's own label. */
  label: string
}

const joinLabel = (name: string, label: string | undefined) =>
  label && label.trim() && label.trim() !== name ? `${name} – ${label.trim()}` : name

/**
 * Every plugin page this user may pick as start page: React routes of active
 * plugins the user may open, plus embedded / in-shell nav entries. The built-in
 * dashboard and the system default are offered by the caller.
 */
export function listHomeOptions(ctx: HomeContext): HomeOption[] {
  const out: HomeOption[] = []
  const seen = new Set<string>()
  const add = (route: string, label: string) => {
    if (seen.has(route) || !isRouteOpenable(route, ctx)) return
    seen.add(route)
    out.push({ route, label })
  }
  for (const plugin of ctx.plugins ?? []) {
    if (!plugin.react_ui || !plugin.is_active) continue
    for (const r of plugin.react_routes) {
      if (r.path.includes(':') || r.path.includes('*')) continue // parameterised: no fixed target
      add(pluginRoutePath(plugin, r.path), joinLabel(plugin.name, r.label))
    }
  }
  const nameOf = new Map((ctx.plugins ?? []).map((p) => [p.id, p.name]))
  for (const e of ctx.navEntries ?? []) {
    if (e.open_mode === 'new_tab') continue
    const route = e.open_mode === 'route' ? e.url : embeddedEntryRoute(e)
    add(route, joinLabel(nameOf.get(e.plugin_id) ?? e.plugin_id, e.label))
  }
  return out
}
