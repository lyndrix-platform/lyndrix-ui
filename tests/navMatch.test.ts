import { test } from 'node:test'
import assert from 'node:assert/strict'
import { splitTarget, targetIsCurrent } from '../src/lib/navMatch'

test('splitTarget separates path, query and drops the hash', () => {
  assert.deepEqual(splitTarget('/apps/x/d?dashboard=a#top'), { path: '/apps/x/d', query: 'dashboard=a' })
  assert.deepEqual(splitTarget('/apps/x/d/'), { path: '/apps/x/d', query: '' })
  assert.deepEqual(splitTarget('/'), { path: '/', query: '' })
})

test('entries that differ only in the query are not active together', () => {
  const a = '/apps/x/dashboards?dashboard=a'
  const b = '/apps/x/dashboards?dashboard=b'
  assert.equal(targetIsCurrent(a, '/apps/x/dashboards', '?dashboard=a'), true)
  assert.equal(targetIsCurrent(b, '/apps/x/dashboards', '?dashboard=a'), false)
})

test('extra parameters in the location do not matter', () => {
  assert.equal(targetIsCurrent('/apps/x/d?dashboard=a', '/apps/x/d', '?view=main&dashboard=a'), true)
})

test('a target without query matches on the path alone', () => {
  assert.equal(targetIsCurrent('/apps/x/d', '/apps/x/d', '?dashboard=a'), true)
  assert.equal(targetIsCurrent('/apps/x/d', '/apps/x/other', ''), false)
})

test('a missing or different value is not current', () => {
  assert.equal(targetIsCurrent('/apps/x/d?dashboard=a', '/apps/x/d', ''), false)
  assert.equal(targetIsCurrent('/apps/x/d?dashboard=a', '/apps/y/d', '?dashboard=a'), false)
  assert.equal(targetIsCurrent('/apps/x/d?dashboard=a%20b', '/apps/x/d', '?dashboard=a+b'), true)
})
