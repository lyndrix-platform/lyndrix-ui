import { useRef } from 'react'

/**
 * Underline tabs on the shared `.lx-tabs` / `.lx-tab` classes, with the tab
 * semantics the hand-rolled copies lacked: the selected tab is exposed to
 * assistive tech, and Left/Right/Home/End move between tabs.
 */
export default function Tabs<T extends string>({
  tabs,
  active,
  onChange,
  label,
  className = '',
}: {
  tabs: { id: T; label: string }[]
  active: T
  onChange: (id: T) => void
  /** Accessible name of the tab list. */
  label?: string
  className?: string
}) {
  const listRef = useRef<HTMLDivElement>(null)

  function onKeyDown(e: React.KeyboardEvent) {
    const i = tabs.findIndex((x) => x.id === active)
    let next = -1
    if (e.key === 'ArrowRight') next = (i + 1) % tabs.length
    else if (e.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = tabs.length - 1
    if (next === -1) return
    e.preventDefault()
    onChange(tabs[next].id)
    listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus()
  }

  return (
    <div ref={listRef} role="tablist" aria-label={label} className={`lx-tabs ${className}`} onKeyDown={onKeyDown}>
      {tabs.map((x) => {
        const selected = x.id === active
        return (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(x.id)}
            className={`lx-tab ${selected ? 'lx-tab--active' : ''}`}
          >
            {x.label}
          </button>
        )
      })}
    </div>
  )
}
