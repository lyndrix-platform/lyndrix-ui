/**
 * The shell's on/off switch. One implementation (it used to be three), with a
 * visible keyboard focus ring, an off state that reads as off in both themes,
 * and a hit area that grows on touch screens without changing the 36×20 track.
 */
export default function Switch({
  checked,
  onChange,
  disabled,
  label,
  className = '',
}: {
  checked: boolean
  onChange: (next: boolean) => void
  disabled?: boolean
  /** Accessible name; also shown as the tooltip. */
  label: string
  className?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={[
        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-fast',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lx-focus-ring)]',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        // Invisible hit-area extension for fingers.
        'coarse:after:absolute coarse:after:-inset-3 coarse:after:content-[""]',
        checked
          ? 'bg-[var(--lx-accent)] border-transparent'
          : 'bg-[var(--lx-elevated)] border-[var(--lx-border)]',
        className,
      ].join(' ')}
    >
      <span
        aria-hidden
        className={[
          'inline-block h-3.5 w-3.5 rounded-full shadow-sm transition-transform duration-fast',
          checked ? 'translate-x-[1.125rem] bg-[var(--lx-on-accent-text)]' : 'translate-x-0.5 bg-[var(--lx-text-muted)]',
        ].join(' ')}
      />
    </button>
  )
}
