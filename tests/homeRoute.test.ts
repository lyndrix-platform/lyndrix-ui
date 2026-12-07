import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  bounceTarget,
  candidatesNeed,
  isRouteOpenable,
  listHomeOptions,
  isSafeRoute,
  readHomePreference,
  resolveHomeRoute,
  type HomeContext,
} from '../src/lib/homeRoute'
import type { AccessView } from '../src/lib/access'
import type { NavEntryOut, PluginOut } from '../src/lib/types'

const plugin = (id: string, routes: string[], over: Partial<PluginOut> = {}): PluginOut =>
  ({
    id,
    name: id,
    version: '1.0.0',
    description: null,
    type: 'PLUGIN',
    is_active: true,
    repo_url: null,
    ui_route: null,
    icon: null,
    status: 'active',
    error_message: null,
    react_ui: true,
    react_routes: routes.map((path) => ({ path, label: path, icon: 'x', sidebar_visible: true })),
    settings_schema: [],
    settings_ui_route: null,
    ...over,
  }) as PluginOut

const access = (over: Partial<AccessView> = {}): AccessView => ({
  status: 'ok',
  username: 'u',
  groups: [],
  is_superadmin: false,
  permissions: [],
  plugins: {},
  ...over,
})

const dash = plugin('lyndrix.plugin.board', ['/', '/wall'])
const granted = access({
  plugins: { 'lyndrix.plugin.board': { visible: true, can_read: true, can_write: false, routes: ['/', '/wall'] } },
})
const ctx = (over: Partial<HomeContext> = {}): HomeContext => ({
  access: granted,
  plugins: [dash],
  navEntries: [],
  ...over,
})

test('isSafeRoute accepts plain same-origin paths', () => {
  for (const ok of ['/dashboard', '/apps/x/y', '/apps/x/?a=1#h', '/a-b_c.d', '/' + 'a'.repeat(199)]) {
    assert.equal(isSafeRoute(ok), true, ok)
  }
})

test('isSafeRoute rejects every unsafe shape', () => {
  const bad: unknown[] = [
    undefined,
    null,
    42,
    '',
    'dashboard',
    'https://evil.example/',
    'javascript:alert(1)',
    '//evil.example',
    '///evil.example',
    '/a//b',
    '/\\evil.example',
    '/a\\b',
    '/a b',
    '/a\tb',
    '/a\nb',
    '/a\u0000b',
    '/a​b'.replace('​', '\u0085'),
    '/a/../b',
    '/a/./b',
    '/a%2Fb',
    '/a%5cb',
    '/' + 'a'.repeat(200),
  ]
  for (const v of bad) assert.equal(isSafeRoute(v), false, JSON.stringify(v))
})

test('/dashboard is always openable, even with no access data', () => {
  assert.equal(isRouteOpenable('/dashboard', { access: undefined, plugins: undefined, navEntries: undefined }), true)
})

test('plugin route: granted, ungranted, unknown, inactive, route-level grant', () => {
  assert.equal(isRouteOpenable('/apps/lyndrix-plugin-board/wall', ctx()), true)
  assert.equal(isRouteOpenable('/apps/lyndrix-plugin-board', ctx()), true) // "/" route, no trailing slash
  assert.equal(isRouteOpenable('/apps/lyndrix-plugin-board/wall?x=1', ctx()), true)
  assert.equal(isRouteOpenable('/apps/lyndrix-plugin-board/nope', ctx()), false)
  assert.equal(isRouteOpenable('/apps/other/wall', ctx()), false)
  assert.equal(isRouteOpenable('/apps/lyndrix-plugin-board/wall', ctx({ access: access() })), false)
  assert.equal(isRouteOpenable('/apps/lyndrix-plugin-board/wall', ctx({ plugins: undefined })), false)
  assert.equal(
    isRouteOpenable('/apps/lyndrix-plugin-board/wall', ctx({ plugins: [plugin('lyndrix.plugin.board', ['/wall'], { is_active: false })] })),
    false,
  )
  assert.equal(
    isRouteOpenable('/apps/lyndrix-plugin-board/wall', ctx({ plugins: [plugin('lyndrix.plugin.board', ['/wall'], { react_ui: false })] })),
    false,
  )
  // only the umbrella route list grants /wall, not /
  const partial = access({
    plugins: { 'lyndrix.plugin.board': { visible: false, can_read: false, can_write: false, routes: ['/wall'] } },
  })
  assert.equal(isRouteOpenable('/apps/lyndrix-plugin-board/wall', ctx({ access: partial })), true)
  assert.equal(isRouteOpenable('/apps/lyndrix-plugin-board', ctx({ access: partial })), false)
  // superadmin passes
  assert.equal(isRouteOpenable('/apps/lyndrix-plugin-board/wall', ctx({ access: access({ is_superadmin: true }) })), true)
})

test('shell pages need their permission; unknown and loop-prone paths are rejected', () => {
  assert.equal(isRouteOpenable('/settings', ctx()), true)
  assert.equal(isRouteOpenable('/plugins', ctx()), false)
  assert.equal(isRouteOpenable('/plugins', ctx({ access: access({ permissions: ['feature:plugins.manage'] }) })), true)
  assert.equal(isRouteOpenable('/users', ctx()), false)
  for (const p of ['/', '/login', '/vault-setup', '/auth/callback', '/nonsense', '/apps/']) {
    assert.equal(isRouteOpenable(p, ctx()), false, p)
  }
})

test('/ext routes are checked against the nav entries', () => {
  const entry = { plugin_id: 'lyndrix.plugin.ext', id: 'wiki', open_mode: 'iframe', url: 'https://x.invalid', label: 'w', icon: null, group: 'g', description: null, order: 1 } as NavEntryOut
  assert.equal(isRouteOpenable('/ext/lyndrix-plugin-ext/wiki', ctx({ navEntries: [entry] })), true)
  assert.equal(isRouteOpenable('/ext/lyndrix-plugin-ext/wiki', ctx({ navEntries: [] })), false)
  assert.equal(isRouteOpenable('/ext/lyndrix-plugin-ext/wiki', ctx({ navEntries: undefined })), false)
  assert.equal(isRouteOpenable('/ext/lyndrix-plugin-ext/wiki', ctx({ navEntries: [{ ...entry, open_mode: 'new_tab' }] })), false)
})

test('resolver: preference, then system, then /dashboard', () => {
  const pref = '/apps/lyndrix-plugin-board/wall'
  assert.equal(resolveHomeRoute({ preference: pref, systemDefault: '/settings' }, ctx()), pref)
  assert.equal(resolveHomeRoute({ systemDefault: '/settings' }, ctx()), '/settings')
  assert.equal(resolveHomeRoute({}, ctx()), '/dashboard')
  assert.equal(resolveHomeRoute({ preference: undefined, systemDefault: undefined }, ctx()), '/dashboard')
})

test('resolver: a failing candidate falls through to the next one', () => {
  // unsafe preference -> system default
  assert.equal(resolveHomeRoute({ preference: '//evil', systemDefault: '/settings' }, ctx()), '/settings')
  // not permitted preference -> system default
  assert.equal(
    resolveHomeRoute({ preference: '/apps/lyndrix-plugin-board/wall', systemDefault: '/settings' }, ctx({ access: access() })),
    '/settings',
  )
  // both bad -> /dashboard
  assert.equal(resolveHomeRoute({ preference: 'x', systemDefault: '/users' }, ctx()), '/dashboard')
  // non-string values
  assert.equal(resolveHomeRoute({ preference: { a: 1 }, systemDefault: 7 }, ctx()), '/dashboard')
})

test('loop guard: a bounce from the home route lands on /dashboard', () => {
  const home = '/apps/lyndrix-plugin-board/wall'
  assert.equal(bounceTarget(home, home), '/dashboard')
  assert.equal(bounceTarget('/apps/lyndrix-plugin-board/wall/', home), '/dashboard')
  assert.equal(bounceTarget('/plugins', home), home)
  assert.equal(bounceTarget('/plugins', '/dashboard'), '/dashboard')
})

test('candidatesNeed only asks for plugin / nav data when a candidate points there', () => {
  assert.deepEqual(candidatesNeed({}), { plugins: false, nav: false })
  assert.deepEqual(candidatesNeed({ preference: '/settings' }), { plugins: false, nav: false })
  assert.deepEqual(candidatesNeed({ systemDefault: '/apps/x/y' }), { plugins: true, nav: false })
  assert.deepEqual(candidatesNeed({ preference: '/ext/a/b' }), { plugins: false, nav: true })
  assert.deepEqual(candidatesNeed({ preference: '//evil' }), { plugins: false, nav: false })
})

test('readHomePreference tolerates both document shapes and junk', () => {
  assert.equal(readHomePreference({ home: { route: '/settings' } }), '/settings')
  assert.equal(readHomePreference({ preferences: { home: { route: '/settings' } } }), '/settings')
  assert.equal(readHomePreference({ home: { route: 5 } }), undefined)
  assert.equal(readHomePreference({}), undefined)
  assert.equal(readHomePreference(null), undefined)
  assert.equal(readHomePreference(undefined), undefined)
})

test('listHomeOptions offers only pages the user may open, labelled plugin + route', () => {
  const entry = { plugin_id: 'lyndrix.plugin.ext', id: 'wiki', open_mode: 'iframe', url: 'https://x.invalid', label: 'Wiki', icon: null, group: 'g', description: null, order: 1 } as NavEntryOut
  const link = { ...entry, id: 'ext', open_mode: 'new_tab' } as NavEntryOut
  const inRoute = { ...entry, id: 'r', open_mode: 'route', url: '/apps/lyndrix-plugin-board/wall', label: 'Wall again' } as NavEntryOut
  const board = plugin('lyndrix.plugin.board', ['/', '/wall', '/item/:id'])
  board.name = 'Board'
  board.react_routes[0].label = 'Board'
  board.react_routes[1].label = 'Wall'
  const opts = listHomeOptions(ctx({ plugins: [board, plugin('lyndrix.plugin.ext', [])], navEntries: [entry, link, inRoute] }))
  assert.deepEqual(opts, [
    { route: '/apps/lyndrix-plugin-board/', label: 'Board' },
    { route: '/apps/lyndrix-plugin-board/wall', label: 'Board – Wall' },
    { route: '/ext/lyndrix-plugin-ext/wiki', label: 'lyndrix.plugin.ext – Wiki' },
  ])
  assert.deepEqual(listHomeOptions(ctx({ access: access() })), [])
  assert.deepEqual(listHomeOptions({ access: undefined, plugins: undefined, navEntries: undefined }), [])
})
