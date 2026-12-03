import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Check,
  CheckCircle,
  Info,
  X,
} from 'lucide-react'
import {
  clearAllNotifications,
  dismissNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationItem,
} from '../lib/api'
import { useSSE } from '../lib/useSSE'
import { toast } from '../lib/toast'
import { POPOVER_PANEL, POPOVER_WRAP, usePopover } from '../lib/overlay'

function severityIcon(type: string) {
  switch (type) {
    case 'positive':
      return CheckCircle
    case 'negative':
      return AlertCircle
    case 'warning':
      return AlertTriangle
    default:
      return Info
  }
}

function severityColor(type: string): string {
  switch (type) {
    case 'positive':
      return 'var(--lx-state-up)'
    case 'negative':
      return 'var(--lx-state-down)'
    case 'warning':
      return 'var(--lx-state-paused)'
    default:
      return 'var(--lx-accent)'
  }
}

/** "3 minutes ago" in the active UI language, without a catalog entry per unit. */
function formatRelative(ts: number, locale: string): string {
  // Backend timestamps are epoch seconds (time.time()).
  const seconds = Math.max(0, Math.floor(Date.now() / 1000 - ts))
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' })
  if (seconds < 60) return rtf.format(0, 'second')
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return rtf.format(-minutes, 'minute')
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return rtf.format(-hours, 'hour')
  return rtf.format(-Math.floor(hours / 24), 'day')
}

const ROW_ACTION =
  'grid place-items-center w-7 h-7 coarse:w-9 coarse:h-9 rounded text-[var(--lx-text-muted)] hover:bg-lx-elevated/50 transition-colors'

export default function NotificationBell() {
  const { t, i18n } = useTranslation('ui')
  const qc = useQueryClient()
  const [confirmClear, setConfirmClear] = useState(false)
  const { open, containerRef, triggerProps } = usePopover({ onClose: () => setConfirmClear(false) })

  const { data, isError } = useQuery({
    queryKey: ['notifications'],
    queryFn: getNotifications,
  })

  useSSE((topic, payload) => {
    if (topic === 'notification:new') {
      qc.invalidateQueries({ queryKey: ['notifications'] })
      const p = payload as { title?: string } | null
      if (p?.title) toast.info(p.title)
    }
  })

  const items: NotificationItem[] = data?.notifications ?? []
  const unread = data?.unread ?? 0

  /** Runs a list mutation, refreshes the list, and reports a failure instead of swallowing it. */
  async function run(action: () => Promise<unknown>) {
    try {
      await action()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('common.error'))
    } finally {
      qc.invalidateQueries({ queryKey: ['notifications'] })
    }
  }

  const title = t('notifications.title', { defaultValue: 'Benachrichtigungen' })
  const triggerLabel =
    unread > 0
      ? t('notifications.label_unread', { count: unread, defaultValue: 'Benachrichtigungen, {{count}} ungelesen' })
      : title

  return (
    <div className={POPOVER_WRAP} ref={containerRef}>
      <button
        type="button"
        className="lx-icon-btn relative"
        title={title}
        aria-label={triggerLabel}
        data-lx-notifications-trigger
        {...triggerProps}
      >
        <Bell size={18} aria-hidden />
        {unread > 0 && (
          <span
            className="absolute top-0 right-0 min-w-[16px] h-4 px-1 rounded-full text-3xs font-semibold flex items-center justify-center"
            style={{ background: 'var(--lx-accent)', color: 'var(--lx-on-accent-text)' }}
            aria-hidden
          >
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className={`${POPOVER_PANEL} w-96`}>
          <div className="flex items-center justify-between gap-3 px-3 py-2 border-b border-[var(--lx-border-soft)]">
            <span className="text-sm font-semibold text-[var(--lx-text)]">{title}</span>
            {items.length > 0 && (
              <div className="flex items-center gap-3 text-xs">
                {confirmClear ? (
                  <>
                    <button
                      type="button"
                      className="font-medium text-[var(--lx-state-down)] hover:underline"
                      onClick={() => {
                        setConfirmClear(false)
                        void run(clearAllNotifications)
                      }}
                    >
                      {t('notifications.clear_all_confirm', { count: items.length, defaultValue: '{{count}} löschen' })}
                    </button>
                    <button
                      type="button"
                      className="text-[var(--lx-text-muted)] hover:text-[var(--lx-text)]"
                      onClick={() => setConfirmClear(false)}
                    >
                      {t('common.cancel', { defaultValue: 'Abbrechen' })}
                    </button>
                  </>
                ) : (
                  <>
                    {unread > 0 && (
                      <button
                        type="button"
                        className="text-[var(--lx-text-muted)] hover:text-[var(--lx-text)] transition-colors"
                        onClick={() => void run(markAllNotificationsRead)}
                      >
                        {t('notifications.mark_all_read', { defaultValue: 'Alle gelesen' })}
                      </button>
                    )}
                    <button
                      type="button"
                      className="text-[var(--lx-text-muted)] hover:text-[var(--lx-state-down)] transition-colors"
                      onClick={() => setConfirmClear(true)}
                    >
                      {t('notifications.clear_all', { defaultValue: 'Alle löschen' })}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="max-h-[min(24rem,60dvh)] overflow-y-auto">
            {isError ? (
              <div className="px-3 py-8 text-center text-sm text-[var(--lx-text-muted)]">
                {t('notifications.load_failed', { defaultValue: 'Benachrichtigungen konnten nicht geladen werden.' })}
              </div>
            ) : items.length === 0 ? (
              <div className="px-3 py-8 text-center text-sm text-[var(--lx-text-muted)]">
                {t('notifications.empty', { defaultValue: 'Keine Benachrichtigungen' })}
              </div>
            ) : (
              <ul>
                {items.map((n) => {
                  const Icon = severityIcon(n.type)
                  return (
                    <li
                      key={n.id}
                      className="flex items-start gap-2.5 pl-3 pr-1.5 py-2.5 border-b border-[var(--lx-border-soft)] last:border-b-0"
                    >
                      <Icon size={16} className="mt-0.5 shrink-0" style={{ color: severityColor(n.type) }} aria-hidden />
                      <div className="flex-1 min-w-0">
                        <p
                          className={[
                            'text-xs break-words',
                            n.read ? 'text-[var(--lx-text-muted)]' : 'text-[var(--lx-text)] font-semibold',
                          ].join(' ')}
                        >
                          {!n.read && (
                            <span
                              className="inline-block w-1.5 h-1.5 mr-1.5 rounded-full align-middle"
                              style={{ background: 'var(--lx-accent)' }}
                              aria-hidden
                            />
                          )}
                          {n.title}
                        </p>
                        <p className="text-2xs text-[var(--lx-text-muted)] mt-0.5 line-clamp-3 break-words">{n.message}</p>
                        <p className="text-3xs text-[var(--lx-text-muted)] mt-1">{formatRelative(n.timestamp, i18n.language)}</p>
                      </div>
                      {/* Always visible: hover-only actions cannot be reached by keyboard or on a phone. */}
                      <div className="flex shrink-0">
                        {!n.read && (
                          <button
                            type="button"
                            className={`${ROW_ACTION} hover:text-[var(--lx-state-up)]`}
                            title={t('notifications.mark_read', { defaultValue: 'Als gelesen markieren' })}
                            aria-label={t('notifications.mark_read', { defaultValue: 'Als gelesen markieren' })}
                            onClick={() => void run(() => markNotificationRead(n.id))}
                          >
                            <Check size={14} aria-hidden />
                          </button>
                        )}
                        <button
                          type="button"
                          className={`${ROW_ACTION} hover:text-[var(--lx-state-down)]`}
                          title={t('notifications.dismiss', { defaultValue: 'Entfernen' })}
                          aria-label={t('notifications.dismiss', { defaultValue: 'Entfernen' })}
                          onClick={() => void run(() => dismissNotification(n.id))}
                        >
                          <X size={14} aria-hidden />
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
