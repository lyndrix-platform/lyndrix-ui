import './domSetup'
import { afterEach, beforeEach, mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import PinDialog, { type PinDialogProps } from '../src/components/PinDialog'

i18n.use(initReactI18next).init({ lng: 'en', resources: {}, initImmediate: false })

let root: Root
let host: HTMLElement
let submitted: string[]
let closed: number

beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_000_000 })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  submitted = []
  closed = 0
})

afterEach(() => {
  act(() => root.unmount())
  document.body.innerHTML = ''
  mock.timers.reset()
})

function render(props: Partial<PinDialogProps> = {}) {
  act(() =>
    root.render(
      createElement(PinDialog, {
        title: 'Unlock',
        onSubmit: (pin: string) => submitted.push(pin),
        onClose: () => {
          closed += 1
        },
        ...props,
      }),
    ),
  )
}

const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]')!
const buttons = () => Array.from(dialog().querySelectorAll<HTMLButtonElement>('button'))
const button = (name: string) => buttons().find((b) => (b.getAttribute('aria-label') ?? b.textContent) === name)!
const press = (name: string) => act(() => button(name).click())
const tick = (ms: number) => act(() => mock.timers.tick(ms))

function keydown(key: string, init: KeyboardEventInit = {}) {
  const target = (document.activeElement ?? document.body) as HTMLElement
  act(() => {
    target.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }))
  })
}

test('taps collect digits, OK hands them over once and clears the entry', () => {
  render()
  assert.equal(button('OK').disabled, true)
  for (const d of '2580') press(d)
  press('Löschen')
  press('7')
  press('OK')
  assert.deepEqual(submitted, ['2587'])
  assert.equal(button('OK').disabled, true)
  press('OK')
  assert.equal(submitted.length, 1)
})

test('the number of digits is neither shown nor announced', () => {
  render()
  press('1')
  const one = dialog().innerHTML
  for (const d of '234567') press(d)
  assert.equal(dialog().innerHTML, one)
  assert.equal(dialog().querySelector('input'), null)
})

test('the physical keyboard works: digits, Backspace, Enter', () => {
  render()
  for (const key of ['1', '2', '3', 'Backspace', '4']) keydown(key)
  keydown('9', { repeat: true })
  keydown('5', { ctrlKey: true })
  keydown('Enter')
  assert.deepEqual(submitted, ['124'])
})

test('Enter on a focused button stays with that button; typing moves the focus off it', () => {
  render()
  act(() => button('5').focus())
  keydown('Enter') // the browser turns this into a click on "5"; the dialog must not submit
  assert.deepEqual(submitted, [])
  keydown('1')
  assert.notEqual(document.activeElement, button('5'))
  keydown('Enter')
  assert.deepEqual(submitted, ['1'])
})

test('the entry stops at maxLength', () => {
  render({ maxLength: 3 })
  for (const d of '123456') press(d)
  press('OK')
  assert.deepEqual(submitted, ['123'])
})

test('Escape closes; focus starts inside and Tab stays inside', () => {
  const outside = document.createElement('button')
  document.body.appendChild(outside)
  outside.focus()
  render()
  assert.ok(dialog().contains(document.activeElement))
  const enabled = buttons().filter((b) => !b.disabled)
  act(() => enabled[enabled.length - 1].focus())
  keydown('Tab')
  assert.equal(document.activeElement, enabled[0])
  keydown('Tab', { shiftKey: true })
  assert.equal(document.activeElement, enabled[enabled.length - 1])
  assert.equal(dialog().getAttribute('aria-modal'), 'true')
  keydown('Escape')
  assert.equal(closed, 1)
})

test('it closes after 30 s without input, and every press restarts the time', () => {
  render()
  tick(29_000)
  keydown('1')
  tick(29_000)
  assert.equal(closed, 0)
  act(() => {
    dialog().dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true }))
  })
  tick(29_999)
  assert.equal(closed, 0)
  tick(1)
  assert.equal(closed, 1)
})

test('while a submit is in flight nothing is accepted and the idle time pauses', () => {
  render({ busy: true })
  press('1')
  keydown('2')
  keydown('Enter')
  tick(120_000)
  assert.deepEqual(submitted, [])
  assert.equal(closed, 0)
  assert.ok(buttons().filter((b) => /^\d$/.test(b.textContent ?? '')).every((b) => b.disabled))
})

test('a lockout shows a countdown, blocks entry and lifts by itself', () => {
  render({ lockedUntil: Date.now() + 65_000, idleMs: 3_600_000 })
  const time = () => dialog().querySelector('[role="timer"]')?.textContent
  assert.equal(time(), '1:05')
  assert.equal(button('1').disabled, true)
  keydown('1')
  keydown('Enter')
  assert.deepEqual(submitted, [])
  tick(5_000)
  assert.equal(time(), '1:00')
  tick(60_000)
  assert.equal(time(), undefined)
  assert.equal(button('1').disabled, false)
  press('OK')
  assert.deepEqual(submitted, [])
})

test('the error text is announced and labels can be replaced', () => {
  render({ error: 'Wrong PIN', labels: { ok: 'Confirm', delete: 'Back' } })
  assert.equal(dialog().querySelector('[role="alert"]')?.textContent, 'Wrong PIN')
  assert.ok(button('Confirm'))
  assert.ok(button('Back'))
})
