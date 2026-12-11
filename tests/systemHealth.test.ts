import test from 'node:test'
import assert from 'node:assert/strict'
import { collectRepairs, collectUpdates } from '../src/lib/systemHealth'
import type { PluginOut } from '../src/lib/types'

const plugin = (id: string, extra: Partial<PluginOut> = {}): PluginOut =>
  ({ id, name: id, type: 'PLUGIN', version: '1.0.0', status: 'active', is_active: true, error_message: null, ...extra }) as PluginOut

test('a healthy system has nothing to repair', () => {
  assert.deepEqual(
    collectRepairs({ plugins: [plugin('a')], health: { ready: true, plugins: { a: { status: 'ok' } } }, system: { vault_connected: true, db_connected: true } }),
    [],
  )
  assert.deepEqual(collectRepairs({}), [])
})

test('every fault status is an error', () => {
  const repairs = collectRepairs({
    plugins: [plugin('slow', { status: 'degraded' }), plugin('dead', { status: 'failed', is_active: false, error_message: 'boom' }), plugin('held', { status: 'blocked' })],
  })
  assert.deepEqual(repairs.map((r) => [r.id, r.severity]), [['fault:slow', 'error'], ['fault:dead', 'error'], ['fault:held', 'error']])
  assert.equal(repairs[1].detail, 'boom')
})

test('a stale error message on a running plugin is not a repair', () => {
  assert.deepEqual(collectRepairs({ plugins: [plugin('a', { error_message: 'Missing dependency' })] }), [])
})

test('what a loaded plugin reports about itself counts; a disabled one does not', () => {
  const health = { ready: true, plugins: { a: { status: 'error', details: { reason: 'no route to host' } }, b: { status: 'error' }, c: { status: 'unknown' } } }
  const repairs = collectRepairs({ plugins: [plugin('a'), plugin('b', { is_active: false, status: 'disabled' }), plugin('c')], health })
  assert.deepEqual(repairs.map((r) => r.id), ['health:a'])
  assert.equal(repairs[0].detail, 'no route to host')
})

test('one fault is listed once even when health agrees', () => {
  const repairs = collectRepairs({ plugins: [plugin('a', { status: 'degraded' })], health: { plugins: { a: { status: 'degraded' } } } })
  assert.equal(repairs.length, 1)
})

test('vault and database come first and replace the vague "degraded"', () => {
  const repairs = collectRepairs({ health: { ready: true, degraded: true, readiness_reasons: [] }, system: { vault_connected: false, db_connected: null } })
  assert.deepEqual(repairs.map((r) => r.kind), ['vault'])
  const vague = collectRepairs({ health: { ready: true, degraded: ['vault'] } })
  assert.deepEqual(vague.map((r) => [r.kind, r.severity, r.detail]), [['degraded', 'warning', 'vault']])
  assert.equal(collectRepairs({ health: { ready: true, degraded: true } }).length, 1)
  // the core sends an empty list when all is well
  assert.deepEqual(collectRepairs({ health: { ready: true, degraded: [] } }), [])
})

test('an instance that is not ready says why', () => {
  const [repair] = collectRepairs({ health: { ready: false, readiness_reasons: ['database', 'vault'] } })
  assert.equal(repair.kind, 'not_ready')
  assert.equal(repair.detail, 'database, vault')
})

test('updates: plugins with a newer release only', () => {
  const updates = collectUpdates([
    plugin('new', { update_available: true, latest_version: 'v2.0.0' }),
    plugin('core', { type: 'CORE', update_available: true, latest_version: 'v2.0.0' }),
    plugin('unknown', { update_available: true, latest_version: null }),
    plugin('current', { update_available: false, latest_version: 'v1.0.0' }),
  ])
  assert.deepEqual(updates.map((p) => p.id), ['new'])
  assert.deepEqual(collectUpdates(undefined), [])
})

test('the reason of a health report comes from its details', () => {
  const detail = (details: Record<string, unknown>) =>
    collectRepairs({ plugins: [plugin('a')], health: { plugins: { a: { status: 'degraded', details } } } })[0].detail
  assert.equal(detail({ error: 'timeout' }), 'timeout')
  assert.equal(detail({ hosts_total: 2, unreachable: { 'host-b': 'refused' } }), 'unreachable: host-b')
  assert.equal(detail({ hosts_total: 2 }), undefined)
})

test('a plugin that declares itself degraded at runtime is a warning, after the errors', () => {
  const runtime = { phase: 'degraded', message: 'catalog unreachable' } as PluginOut['runtime']
  const repairs = collectRepairs({ plugins: [plugin('a', { runtime }), plugin('b', { status: 'failed', is_active: false })] })
  assert.deepEqual(repairs.map((r) => [r.id, r.severity]), [['fault:b', 'error'], ['runtime:a', 'warning']])
  assert.equal(repairs[1].detail, 'catalog unreachable')
})
