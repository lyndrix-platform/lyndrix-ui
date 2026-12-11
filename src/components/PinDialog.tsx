import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Delete } from 'lucide-react'
import Dialog from './Dialog'

/**
 * Numeric keypad dialog for entering a PIN, shared with plugin bundles through
 * `window.__lyndrix_ui.PinDialog`.
 *
 * Mount it to open it, unmount it to close it. It never says how many digits
 * were entered or are expected: the display shows the same mask for one digit
 * and for sixteen, and nothing is announced per digit. The entry lives in a ref
 * only, is handed to `onSubmit` once and cleared right away.
 */
export interface PinDialogLabels {
  /** Shown while nothing is entered. */
  prompt: string
  /** Announced to screen readers once something is entered (never how much). */
  entered: string
  ok: string
  delete: string
  /** Accessible name of the keypad. */
  keypad: string
  /** Headline of the lockout; the remaining time follows. */
  locked: string
}

export interface PinDialogProps {
  title: ReactNode
  subtitle?: ReactNode
  /** Called with the digits when OK is pressed. The dialog stays open: unmount it on success. */
  onSubmit: (pin: string) => void
  /** Close button, Escape, or no input for `idleMs`. */
  onClose: () => void
  /** Already translated error text, e.g. after a wrong PIN. */
  error?: string | null
  /** Epoch milliseconds until which entry is blocked. */
  lockedUntil?: number | null
  /** A submit is in flight: entry is disabled and the idle timer pauses. */
  busy?: boolean
  /** Hard cap on the entry; not shown anywhere. */
  maxLength?: number
  /** Close after this long without input. */
  idleMs?: number
  /** Translations; anything missing comes from the shell's `ui:pin.*`. */
  labels?: Partial<PinDialogLabels>
}

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9']
const MASK = '••••••'

const secondsLeft = (until: number | null | undefined): number =>
  until ? Math.max(0, Math.ceil((until - Date.now()) / 1000)) : 0

function clockText(total: number): string {
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

export default function PinDialog({
  title,
  subtitle,
  onSubmit,
  onClose,
  error,
  lockedUntil,
  busy = false,
  maxLength = 16,
  idleMs = 30_000,
  labels,
}: PinDialogProps) {
  const { t } = useTranslation('ui')
  const text: PinDialogLabels = {
    prompt: labels?.prompt ?? t('pin.prompt', { defaultValue: 'PIN eingeben' }),
    entered: labels?.entered ?? t('pin.entered', { defaultValue: 'Eingabe vorhanden' }),
    ok: labels?.ok ?? t('pin.ok', { defaultValue: 'OK' }),
    delete: labels?.delete ?? t('pin.delete', { defaultValue: 'Löschen' }),
    keypad: labels?.keypad ?? t('pin.keypad', { defaultValue: 'Ziffernfeld' }),
    locked: labels?.locked ?? t('pin.locked', { defaultValue: 'Gesperrt' }),
  }

  const entry = useRef('')
  const [filled, setFilled] = useState(false)
  const bodyRef = useRef<HTMLDivElement>(null)

  const [remaining, setRemaining] = useState(() => secondsLeft(lockedUntil))
  useEffect(() => {
    setRemaining(secondsLeft(lockedUntil))
    if (!secondsLeft(lockedUntil)) return
    const timer = setInterval(() => {
      const left = secondsLeft(lockedUntil)
      setRemaining(left)
      if (!left) clearInterval(timer)
    }, 500)
    return () => clearInterval(timer)
  }, [lockedUntil])
  const locked = remaining > 0
  const blocked = busy || locked

  const clear = useCallback(() => {
    entry.current = ''
    setFilled(false)
  }, [])
  // Nothing typed survives a lockout or the dialog itself.
  useEffect(() => {
    if (locked) clear()
  }, [locked, clear])
  useEffect(
    () => () => {
      entry.current = ''
    },
    [],
  )

  // A key that is about to be disabled must not take the focus with it.
  const holdFocus = useCallback(() => bodyRef.current?.focus({ preventScroll: true }), [])

  const add = useCallback(
    (digit: string) => {
      if (blocked || entry.current.length >= maxLength) return
      entry.current += digit
      setFilled(true)
    },
    [blocked, maxLength],
  )
  const remove = useCallback(() => {
    if (blocked) return
    entry.current = entry.current.slice(0, -1)
    setFilled(entry.current.length > 0)
  }, [blocked])
  const submit = useCallback(() => {
    if (blocked || !entry.current) return
    const pin = entry.current
    holdFocus()
    clear()
    onSubmit(pin)
  }, [blocked, clear, holdFocus, onSubmit])

  // Idle close: restarted by every press, paused while a submit is in flight.
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    if (busy) return
    let timer = setTimeout(() => closeRef.current(), idleMs)
    const touch = () => {
      clearTimeout(timer)
      timer = setTimeout(() => closeRef.current(), idleMs)
    }
    document.addEventListener('keydown', touch, true)
    document.addEventListener('pointerdown', touch, true)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('keydown', touch, true)
      document.removeEventListener('pointerdown', touch, true)
    }
  }, [busy, idleMs])

  // Physical keyboard. Escape and Tab are handled by the Dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault()
        if (e.repeat) return
        // Enter must submit after typing, not press whatever button had focus.
        holdFocus()
        add(e.key)
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault()
        remove()
      } else if (e.key === 'Enter') {
        // A focused button keeps its own Enter.
        if (e.target instanceof Element && e.target.closest('button')) return
        e.preventDefault()
        if (!e.repeat) submit()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [add, remove, submit, holdFocus])

  const key = (digit: string) => (
    <button
      key={digit}
      type="button"
      className="lx-btn lx-btn--secondary lx-pin__key"
      disabled={blocked}
      // A tap or click leaves the focus where it is; Tab still reaches every key.
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => add(digit)}
    >
      {digit}
    </button>
  )

  return (
    <Dialog title={title} subtitle={subtitle} onClose={onClose} size="sm" dismissOnBackdrop={false} className="lx-pin-dialog">
      <div ref={bodyRef} className="lx-pin" tabIndex={-1} data-autofocus>
        <div className="lx-pin__display">
          <span aria-hidden="true" className={filled ? 'lx-pin__mask' : 'lx-pin__prompt'}>
            {filled ? MASK : text.prompt}
          </span>
          <span className="sr-only" role="status">
            {filled ? text.entered : text.prompt}
          </span>
        </div>

        {locked && (
          <p className="lx-pin__locked">
            {/* Announced once; the ticking time would be read out every second. */}
            <span role="status">{text.locked}</span>
            <span className="lx-pin__time" role="timer">
              {clockText(remaining)}
            </span>
          </p>
        )}
        {error && (
          <p className="lx-pin__error" role="alert">
            {error}
          </p>
        )}

        <div className="lx-pin__pad" role="group" aria-label={text.keypad}>
          {DIGITS.map(key)}
          <button
            type="button"
            className="lx-btn lx-btn--ghost lx-pin__key"
            disabled={blocked || !filled}
            aria-label={text.delete}
            title={text.delete}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              // Deleting the last digit disables this button.
              holdFocus()
              remove()
            }}
          >
            <Delete size={22} aria-hidden />
          </button>
          {key('0')}
          <button
            type="button"
            className="lx-btn lx-btn--primary lx-pin__key"
            disabled={blocked || !filled}
            aria-busy={busy}
            onMouseDown={(e) => e.preventDefault()}
            onClick={submit}
          >
            {text.ok}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
