import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  NO_FILTERS,
  applyFilters,
  groupByKind,
  hasActiveFilters,
  kindCounts,
  normalizeKind,
  normalizeTags,
  parseFilters,
  writeFilters,
  type Filterable,
  type PluginFilters,
} from '../src/lib/pluginFilters'

const items: Filterable[] = [
  { name: 'Docker Manager', id: 'lyndrix.plugin.docker', description: 'Containers and images', tags: ['docker', 'infra'] },
  { name: 'Authentik', id: 'lyndrix.plugin.authentik', description: 'SSO connector', kind: 'connector', tags: ['sso', 'Infra'] },
  { name: 'Uptime card', id: 'lyndrix.plugin.uptime', kind: 'card', tags: ['monitoring'] },
  { name: 'Ops board', id: 'lyndrix.plugin.board', description: 'Wall display', kind: 'dashboard' },
  { name: 'Legacy', id: 'lyndrix.plugin.legacy', kind: 'something-new' },
]
const f = (over: Partial<PluginFilters>): PluginFilters => ({ ...NO_FILTERS, ...over })
const names = (list: Filterable[]) => list.map((i) => i.name)

test('missing or unknown kind is app; tags are cleaned', () => {
  assert.equal(normalizeKind(undefined), 'app')
  assert.equal(normalizeKind('nope'), 'app')
  assert.equal(normalizeKind(5), 'app')
  assert.equal(normalizeKind('card'), 'card')
  assert.deepEqual(normalizeTags(undefined), [])
  assert.deepEqual(normalizeTags('x'), [])
  assert.deepEqual(normalizeTags([' a ', 'A', '', 3, 'b']), ['a', 'b'])
})

test('search matches name, id, description and tags, case-insensitively', () => {
  assert.deepEqual(names(applyFilters(items, f({ q: 'DOCKER' }))), ['Docker Manager'])
  assert.deepEqual(names(applyFilters(items, f({ q: 'plugin.authentik' }))), ['Authentik'])
  assert.deepEqual(names(applyFilters(items, f({ q: 'wall display' }))), ['Ops board'])
  assert.deepEqual(names(applyFilters(items, f({ q: 'monitoring' }))), ['Uptime card'])
  assert.deepEqual(names(applyFilters(items, f({ q: '  ' }))), names(items))
  assert.deepEqual(applyFilters(items, f({ q: 'zzz' })), [])
  // terms are ANDed
  assert.deepEqual(names(applyFilters(items, f({ q: 'sso connector' }))), ['Authentik'])
  assert.deepEqual(applyFilters(items, f({ q: 'sso docker' })), [])
})

test('kind filter: unknown kinds count as app', () => {
  assert.deepEqual(names(applyFilters(items, f({ kind: 'app' }))), ['Docker Manager', 'Legacy'])
  assert.deepEqual(names(applyFilters(items, f({ kind: 'card' }))), ['Uptime card'])
  assert.deepEqual(applyFilters(items, f({ kind: 'theme' })), [])
})

test('tag filter is exact and case-insensitive', () => {
  assert.deepEqual(names(applyFilters(items, f({ tag: 'infra' }))), ['Docker Manager', 'Authentik'])
  assert.deepEqual(applyFilters(items, f({ tag: 'infr' })), [])
})

test('filters combine with AND', () => {
  assert.deepEqual(names(applyFilters(items, f({ tag: 'infra', kind: 'connector' }))), ['Authentik'])
  assert.deepEqual(names(applyFilters(items, f({ tag: 'infra', q: 'sso' }))), ['Authentik'])
  assert.deepEqual(applyFilters(items, f({ tag: 'infra', kind: 'card' })), [])
  assert.deepEqual(names(applyFilters(items, f({ kind: 'app', q: 'legacy' }))), ['Legacy'])
})

test('kind counts and groups follow the display order and skip empty kinds', () => {
  assert.deepEqual(kindCounts(items), [
    { kind: 'app', count: 2 },
    { kind: 'connector', count: 1 },
    { kind: 'card', count: 1 },
    { kind: 'dashboard', count: 1 },
  ])
  assert.deepEqual(kindCounts([]), [])
  assert.deepEqual(groupByKind(items).map((g) => [g.kind, g.items.length]), [
    ['app', 2],
    ['connector', 1],
    ['card', 1],
    ['dashboard', 1],
  ])
  assert.deepEqual(kindCounts([{ name: 'a' }, { name: 'b', kind: 'app' }]), [{ kind: 'app', count: 2 }])
})

test('URL round trip keeps other params and drops empty filters', () => {
  const full = f({ q: 'docker  x', kind: 'connector', tag: 'infra' })
  const written = writeFilters(new URLSearchParams('tab=marketplace'), full)
  assert.equal(written.get('tab'), 'marketplace')
  assert.deepEqual(parseFilters(new URLSearchParams(written.toString())), full)

  const cleared = writeFilters(written, NO_FILTERS)
  assert.equal(cleared.toString(), 'tab=marketplace')
  assert.equal(writeFilters(new URLSearchParams(), f({ q: '   ' })).toString(), '')
})

test('parseFilters ignores unknown kinds and blank values', () => {
  assert.deepEqual(parseFilters(new URLSearchParams('kind=bogus&tag=%20&q=')), NO_FILTERS)
  assert.deepEqual(parseFilters(new URLSearchParams('')), NO_FILTERS)
  assert.equal(hasActiveFilters(NO_FILTERS), false)
  assert.equal(hasActiveFilters(f({ q: ' ' })), false)
  assert.equal(hasActiveFilters(f({ tag: 'x' })), true)
})
