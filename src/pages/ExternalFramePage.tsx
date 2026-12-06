import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ExternalLink } from 'lucide-react'
import { getPluginIcon } from '../lib/icons'
import { safePluginId, useNavEntries } from '../lib/nav'
import { useHomeRoute } from '../lib/useHomeRoute'

/**
 * Embedded page for a plugin-registered sidebar entry (core API ≥ 1.9):
 * /ext/:pluginId/:entryId renders the entry's URL in a full-height iframe with
 * a slim header. Entries with open_mode "new_tab" get a launcher instead —
 * services that forbid embedding (X-Frame-Options / CSP) are configured that way.
 */
export default function ExternalFramePage() {
  const { t } = useTranslation('ui')
  const { pluginId, entryId } = useParams<{ pluginId: string; entryId: string }>()
  const { data: entries, isPending } = useNavEntries()
  const home = useHomeRoute()
  // URL whose document has finished loading (see the iframe below).
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null)

  const entry = entries?.find(
    (e) => safePluginId(e.plugin_id) === pluginId && e.id === decodeURIComponent(entryId ?? ''),
  )

  if (isPending && !entries) {
    return (
      <div className="max-w-5xl mx-auto px-6 py-8 flex gap-3 items-center">
        <div className="lx-spinner shrink-0" aria-hidden />
        <p className="text-sm text-[var(--lx-text-muted)]">{t('shell.loading_plugin')}</p>
      </div>
    )
  }

  if (!entry) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-10 flex flex-col items-center gap-3 text-center">
        <p className="text-sm text-[var(--lx-text-muted)]">{t('external.not_found')}</p>
        <Link to={home.route} className="lx-btn lx-btn--secondary lx-btn--sm">
          {t('nav.start_page', { defaultValue: 'Startseite' })}
        </Link>
      </div>
    )
  }

  const Icon = getPluginIcon(entry.icon)

  if (entry.open_mode === 'new_tab') {
    return (
      <div className="max-w-3xl mx-auto px-6 py-10 flex flex-col items-center gap-4 text-center">
        <Icon size={28} className="text-[var(--lx-accent)]" aria-hidden />
        <h1 className="text-lg font-semibold text-[var(--lx-text)]">{entry.label}</h1>
        {entry.description && (
          <p className="text-sm text-[var(--lx-text-muted)]">{entry.description}</p>
        )}
        <p className="text-sm text-[var(--lx-text-muted)]">{t('external.opens_new_tab')}</p>
        <a
          href={entry.url}
          target="_blank"
          rel="noreferrer"
          className="lx-btn lx-btn--primary"
        >
          <ExternalLink size={14} aria-hidden />
          {t('external.open_new_tab')}
        </a>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2.5 px-4 py-2 border-b border-[var(--lx-border-soft)] bg-[var(--lx-surface)] shrink-0">
        <Icon size={16} className="text-[var(--lx-accent)] shrink-0" aria-hidden />
        <h1 className="text-sm font-semibold text-[var(--lx-text)] truncate">{entry.label}</h1>
        <span className="hidden sm:inline text-2xs text-[var(--lx-text-muted)] truncate">
          {t('external.blocked_hint')}
        </span>
        <a
          href={entry.url}
          target="_blank"
          rel="noreferrer"
          title={t('external.open_new_tab')}
          aria-label={t('external.open_new_tab')}
          className="ml-auto lx-btn lx-btn--secondary lx-btn--sm shrink-0"
        >
          <ExternalLink size={14} aria-hidden />
          <span className="hidden sm:inline">{t('external.open_new_tab')}</span>
        </a>
      </div>
      <iframe
        key={entry.url}
        src={entry.url}
        title={entry.label}
        onLoad={() => setLoadedUrl(entry.url)}
        // An embedded page that sets no background expects the browser's white
        // canvas, so it gets one — but only once it has loaded. Until then the
        // frame keeps the shell's surface instead of flashing white in a dark theme.
        className={`flex-1 w-full border-0 ${loadedUrl === entry.url ? 'bg-white' : 'bg-[var(--lx-surface)]'}`}
        allow="fullscreen; clipboard-read; clipboard-write"
        referrerPolicy="no-referrer-when-downgrade"
      />
    </div>
  )
}
