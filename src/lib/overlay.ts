import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'

/**
 * Shared behaviour for everything that opens above the page: dialogs, drawers
 * and header popovers. One implementation of Escape, focus handling and
 * outside-click instead of one per overlay.
 */

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

function focusableIn(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => el.getClientRects().length > 0,
  )
}

// Open layers, innermost last. Escape only reaches the top one, so a confirm
// dialog opened from a drawer closes alone instead of taking the drawer with it.
const layers: symbol[] = []

/** Calls `onEscape` when Escape is pressed while this is the topmost open layer. */
export function useEscapeLayer(active: boolean, onEscape: () => void) {
  const cb = useRef(onEscape)
  cb.current = onEscape

  useEffect(() => {
    if (!active) return
    const id = Symbol('overlay')
    layers.push(id)
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape' || layers[layers.length - 1] !== id) return
      e.stopPropagation()
      cb.current()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      const i = layers.indexOf(id)
      if (i !== -1) layers.splice(i, 1)
    }
  }, [active])
}

/**
 * Modal focus handling for the element in `ref`: moves focus inside when it
 * opens (an `[autofocus]`/`[data-autofocus]` child, else the container), keeps
 * Tab cycling inside, and gives focus back to whatever had it on close.
 */
export function useModalFocus(ref: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const root = ref.current
    if (!active || !root) return
    const previous = document.activeElement as HTMLElement | null

    if (!root.contains(document.activeElement)) {
      const preferred = root.querySelector<HTMLElement>('[data-autofocus]')
      ;(preferred ?? root).focus({ preventScroll: true })
    }

    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Tab' || !root) return
      const items = focusableIn(root)
      if (items.length === 0) {
        e.preventDefault()
        root.focus()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const current = document.activeElement
      if (e.shiftKey && (current === first || current === root)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && current === last) {
        e.preventDefault()
        first.focus()
      } else if (!root.contains(current)) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      // Only hand focus back if it is still inside the closing overlay (or lost);
      // a click elsewhere that closed it already chose where focus belongs.
      const now = document.activeElement
      if (previous?.isConnected && (!now || now === document.body || root.contains(now))) {
        previous.focus({ preventScroll: true })
      }
    }
  }, [ref, active])
}

/**
 * State and wiring for a header popover: toggles from its trigger, closes on
 * outside press and on Escape (returning focus to the trigger), and exposes the
 * open state to assistive tech.
 */
export function usePopover<T extends HTMLElement = HTMLDivElement>(
  options: { haspopup?: 'menu' | 'dialog'; onClose?: () => void } = {},
) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<T>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(options.onClose)
  onCloseRef.current = options.onClose

  const close = useCallback(() => {
    setOpen(false)
    onCloseRef.current?.()
  }, [])

  useEffect(() => {
    if (!open) return
    function onDown(e: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) close()
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open, close])

  useEscapeLayer(open, () => {
    close()
    triggerRef.current?.focus()
  })

  return {
    open,
    close,
    containerRef,
    triggerProps: {
      ref: triggerRef,
      'aria-expanded': open,
      'aria-haspopup': options.haspopup,
      onClick: () => (open ? close() : setOpen(true)),
    },
  }
}

/**
 * Class lists for a header popover. On desktop the panel hangs off its trigger;
 * below `md` the wrapper is static, so the panel anchors to the (positioned) top
 * bar instead and spans the screen width — a 288px menu no longer hangs off the
 * left edge of a phone.
 */
export const POPOVER_WRAP = 'md:relative'
export const POPOVER_PANEL =
  'lx-popover absolute z-dropdown overflow-hidden mt-2 right-0 max-md:left-3 max-md:right-3 max-md:top-full max-md:!w-auto'
/** A row inside a header popover (link or button). */
export const POPOVER_ITEM =
  'w-full flex items-center gap-2.5 px-3 py-2 coarse:min-h-11 text-left text-sm text-[var(--lx-text-muted)] hover:text-[var(--lx-text)] hover:bg-lx-elevated/50 focus-visible:bg-lx-elevated/50 focus-visible:text-[var(--lx-text)] focus-visible:outline-none transition-colors'
