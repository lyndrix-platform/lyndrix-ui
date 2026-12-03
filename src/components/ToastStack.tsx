import { useState, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { toast as toastBus } from '../lib/toast'
import type { Toast, ToastLevel } from '../lib/toast'

// Confirmations can go quickly; an error has to be read (and often copied into
// a search), so it stays long enough for that and can be dismissed by hand.
const DURATION_MS: Record<ToastLevel, number> = { success: 4000, info: 5000, error: 12000 }

const LEVEL: Record<ToastLevel, { Icon: typeof Info; tone: string }> = {
  success: { Icon: CheckCircle2, tone: 'var(--lx-state-up)' },
  error: { Icon: AlertCircle, tone: 'var(--lx-state-down)' },
  info: { Icon: Info, tone: 'var(--lx-accent)' },
}

export default function ToastStack() {
  const { t } = useTranslation('ui')
  const [toasts, setToasts] = useState<Toast[]>([])

  const dismiss = useCallback((id: number) => setToasts((prev) => prev.filter((x) => x.id !== id)), [])

  useEffect(() => {
    return toastBus._subscribe((item) => {
      setToasts((prev) => [...prev, item])
      setTimeout(() => dismiss(item.id), DURATION_MS[item.level])
    })
  }, [dismiss])

  // Portalled last into <body> on the toast layer, so feedback is never covered
  // by a dialog or the theme editor. The live regions stay mounted while empty —
  // a region that appears together with its first message is not announced.
  return createPortal(
    <div className="lx-toast-stack fixed z-toast flex flex-col gap-2 pointer-events-none">
      <div role="status" aria-live="polite" className="flex flex-col gap-2">
        {toasts.filter((x) => x.level !== 'error').map((x) => (
          <ToastItem key={x.id} toast={x} onDismiss={dismiss} closeLabel={t('common.close')} />
        ))}
      </div>
      <div role="alert" className="flex flex-col gap-2">
        {toasts.filter((x) => x.level === 'error').map((x) => (
          <ToastItem key={x.id} toast={x} onDismiss={dismiss} closeLabel={t('common.close')} />
        ))}
      </div>
    </div>,
    document.body,
  )
}

function ToastItem({
  toast,
  onDismiss,
  closeLabel,
}: {
  toast: Toast
  onDismiss: (id: number) => void
  closeLabel: string
}) {
  const { Icon, tone } = LEVEL[toast.level]
  return (
    <div
      className="pointer-events-auto flex items-start gap-2.5 pl-3.5 pr-1.5 py-2 rounded-lg border text-sm text-[var(--lx-text)] shadow-lg"
      style={{
        background: `color-mix(in srgb, ${tone} 10%, var(--lx-surface))`,
        borderColor: `color-mix(in srgb, ${tone} 40%, transparent)`,
      }}
    >
      <Icon size={16} className="mt-1 shrink-0" style={{ color: tone }} aria-hidden />
      <span className="flex-1 min-w-0 py-0.5 break-words">{toast.message}</span>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className="shrink-0 p-1.5 rounded text-[var(--lx-text-muted)] hover:text-[var(--lx-text)] transition-colors"
        aria-label={closeLabel}
      >
        <X size={14} aria-hidden />
      </button>
    </div>
  )
}
