// Plugin kinds and the filter logic of the plugin manager / marketplace.
//
// Pure and dependency-free: the page keeps the state in the URL query string
// (`?tab=…&kind=…&tag=…&q=…`) and uses these helpers to read it, write it and
// apply it to a list. Older cores send neither `kind` nor `tags`; both are
// treated as "app" / "no tags".

/** Display order of the kinds (section order on the installed tab, chip order). */
export const PLUGIN_KINDS = [
  'app',
  'connector',
  'card',
  'dashboard',
  'notifier',
  'service',
  'theme',
] as const

export type PluginKind = (typeof PLUGIN_KINDS)[number]

/** Missing or unknown kinds count as `app`, so a newer core never hides a plugin. */
export function normalizeKind(kind: unknown): PluginKind {
  return typeof kind === 'string' && (PLUGIN_KINDS as readonly string[]).includes(kind)
    ? (kind as PluginKind)
    : 'app'
}

/** A clean tag list: strings only, trimmed, de-duplicated (case-insensitively). */
export function normalizeTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of tags) {
    if (typeof raw !== 'string') continue
    const tag = raw.trim()
    const key = tag.toLowerCase()
    if (!tag || seen.has(key)) continue
    seen.add(key)
    out.push(tag)
  }
  return out
}

/** The fields the filters look at (PluginOut and MarketplacePlugin both fit). */
export interface Filterable {
  name: string
  id?: string
  description?: string | null
  kind?: string
  tags?: string[]
}

export interface PluginFilters {
  /** Free-text search, as typed. */
  q: string
  kind: PluginKind | null
  tag: string | null
}

export const NO_FILTERS: PluginFilters = { q: '', kind: null, tag: null }

export function hasActiveFilters(f: PluginFilters): boolean {
  return f.q.trim() !== '' || f.kind !== null || f.tag !== null
}

/** Read the filters from the query string. Unknown kinds and blanks are ignored. */
export function parseFilters(params: URLSearchParams): PluginFilters {
  const rawKind = params.get('kind')
  const kind = rawKind && (PLUGIN_KINDS as readonly string[]).includes(rawKind) ? (rawKind as PluginKind) : null
  const tag = params.get('tag')?.trim() || null
  return { q: params.get('q') ?? '', kind, tag }
}

/** Write the filters into a copy of `params`; other keys (e.g. `tab`) are kept,
 *  empty filters are removed so a clean view has a clean URL. */
export function writeFilters(params: URLSearchParams, f: PluginFilters): URLSearchParams {
  const next = new URLSearchParams(params)
  const set = (key: string, value: string | null) => {
    if (value) next.set(key, value)
    else next.delete(key)
  }
  set('kind', f.kind)
  set('tag', f.tag)
  set('q', f.q.trim() === '' ? null : f.q)
  return next
}

/** Search text of an item: name, id, description and tags, lower-cased. */
function haystack(item: Filterable): string {
  return [item.name, item.id ?? '', item.description ?? '', ...normalizeTags(item.tags)]
    .join('\n')
    .toLowerCase()
}

/** Every whitespace-separated search term must occur somewhere (AND). */
function matchesQuery(item: Filterable, q: string): boolean {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean)
  if (terms.length === 0) return true
  const text = haystack(item)
  return terms.every((term) => text.includes(term))
}

/** Search AND kind AND tag. */
export function matchesFilters(item: Filterable, f: PluginFilters): boolean {
  if (f.kind !== null && normalizeKind(item.kind) !== f.kind) return false
  if (f.tag !== null) {
    const wanted = f.tag.toLowerCase()
    if (!normalizeTags(item.tags).some((t) => t.toLowerCase() === wanted)) return false
  }
  return matchesQuery(item, f.q)
}

export function applyFilters<T extends Filterable>(items: readonly T[], f: PluginFilters): T[] {
  return items.filter((item) => matchesFilters(item, f))
}

/** Kinds that occur in `items`, in display order, with their counts. */
export function kindCounts(items: readonly Filterable[]): Array<{ kind: PluginKind; count: number }> {
  const counts = new Map<PluginKind, number>()
  for (const item of items) {
    const kind = normalizeKind(item.kind)
    counts.set(kind, (counts.get(kind) ?? 0) + 1)
  }
  return PLUGIN_KINDS.filter((k) => counts.has(k)).map((kind) => ({ kind, count: counts.get(kind)! }))
}

/** Items grouped by kind in display order; empty groups are left out. */
export function groupByKind<T extends Filterable>(items: readonly T[]): Array<{ kind: PluginKind; items: T[] }> {
  return PLUGIN_KINDS.map((kind) => ({ kind, items: items.filter((i) => normalizeKind(i.kind) === kind) })).filter(
    (g) => g.items.length > 0,
  )
}
