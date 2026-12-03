import { useTranslation } from 'react-i18next'
import { CircleAlert, RefreshCw } from 'lucide-react'

/**
 * Stand-ins for a list or page that has no data to show *yet* or *because the
 * request failed*. Neither is the same as "there is nothing": an API hiccup
 * must never read as "no plugins installed".
 */

export function LoadingBlock({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation('ui')
  return (
    <div className={`flex justify-center ${compact ? 'py-6' : 'py-12'}`}>
      <div className="lx-spinner" role="status" aria-label={t('common.loading')} />
    </div>
  )
}

export function ErrorBlock({
  title,
  error,
  onRetry,
  retrying = false,
  compact = false,
}: {
  /** What could not be loaded, e.g. "Plugins konnten nicht geladen werden." */
  title?: string
  error?: unknown
  onRetry?: () => void
  retrying?: boolean
  compact?: boolean
}) {
  const { t } = useTranslation('ui')
  const detail = error instanceof Error ? error.message : undefined
  return (
    <div
      role="alert"
      className={`lx-card flex flex-col items-center gap-3 text-center px-6 ${compact ? 'py-6' : 'py-10'}`}
    >
      <CircleAlert size={24} className="text-[var(--lx-state-down)]" aria-hidden />
      <div>
        <p className="text-sm font-semibold text-[var(--lx-text)]">{title ?? t('common.error_loading')}</p>
        {detail && <p className="text-xs text-[var(--lx-text-muted)] mt-1 break-words">{detail}</p>}
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} disabled={retrying} className="lx-btn lx-btn--secondary lx-btn--sm">
          <RefreshCw size={13} className={retrying ? 'animate-spin' : ''} aria-hidden />
          {t('plugin_runtime.retry', { defaultValue: 'Erneut versuchen' })}
        </button>
      )}
    </div>
  )
}
