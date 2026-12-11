import { useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { X } from 'lucide-react'
import { useEscapeLayer, useModalFocus } from '../lib/overlay'

const WIDTH = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
} as const

interface DialogProps {
  title: ReactNode
  /** Secondary line under the title (plugin id, endpoint, source…). */
  subtitle?: ReactNode
  onClose: () => void
  size?: keyof typeof WIDTH
  children: ReactNode
  /** Action row, right-aligned. */
  footer?: ReactNode
  /** Extra controls in the header, left of the close button. */
  headerActions?: ReactNode
  /** Rule under the header / above the footer, for long scrolling bodies. */
  divided?: boolean
  /** Fill the available height (log viewers) instead of fitting the content. */
  fill?: boolean
  /** A press on the scrim closes the dialog. Off for flows that must not be lost. */
  dismissOnBackdrop?: boolean
  bodyClassName?: string
  /** Extra class on the dialog panel. */
  className?: string
}

/**
 * The shell's one modal dialog.
 *
 * Portalled to `document.body`: several shell surfaces (header, cards) carry a
 * backdrop-filter, which makes them the containing block for `position: fixed`
 * and would confine an overlay rendered inside them to that box. Built on the
 * shared `.lx-modal-overlay` / `.lx-modal` classes, on the `--lx-z-modal` layer.
 */
export default function Dialog({
  title,
  subtitle,
  onClose,
  size = 'md',
  children,
  footer,
  headerActions,
  divided = false,
  fill = false,
  dismissOnBackdrop = true,
  bodyClassName,
  className = '',
}: DialogProps) {
  const { t } = useTranslation('ui')
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()

  useEscapeLayer(true, onClose)
  useModalFocus(panelRef, true)

  return createPortal(
    <div
      className="lx-modal-overlay lx-dialog-overlay"
      onMouseDown={(e) => {
        if (dismissOnBackdrop && e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`lx-modal lx-dialog w-full ${WIDTH[size]} ${fill ? 'lx-dialog--fill' : ''} ${className}`}
      >
        <div
          className={`flex items-start justify-between gap-4 pl-5 pr-3 pt-4 shrink-0 ${
            divided ? 'pb-3 border-b border-[var(--lx-border-soft)]' : 'pb-1'
          }`}
        >
          <div className="min-w-0 pt-0.5">
            <h2 id={titleId} className="text-base font-semibold text-[var(--lx-text)] break-words">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-[var(--lx-text-muted)] mt-0.5 truncate">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              className="lx-icon-btn"
              aria-label={t('common.close')}
              title={t('common.close')}
            >
              <X size={16} aria-hidden />
            </button>
          </div>
        </div>

        <div className={bodyClassName ?? 'px-5 py-4 overflow-y-auto flex-1 min-h-0'}>{children}</div>

        {footer && (
          <div
            className={`flex flex-wrap justify-end gap-2 px-5 shrink-0 ${
              divided ? 'py-3 border-t border-[var(--lx-border-soft)]' : 'pb-4'
            }`}
          >
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
