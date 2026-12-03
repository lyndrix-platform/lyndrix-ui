import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { KeyRound, LogOut, Settings, SlidersHorizontal, User, Users } from 'lucide-react'
import { getMe, logout } from '../lib/auth'
import { can, useAccess } from '../lib/access'
import { getPluginIcon } from '../lib/icons'
import { POPOVER_ITEM, POPOVER_PANEL, POPOVER_WRAP, usePopover } from '../lib/overlay'
import { usePluginSettingsTarget } from '../lib/usePluginSettingsTarget'
import PluginSettingsModal from './PluginSettingsModal'

export default function ProfileMenu() {
  const { t } = useTranslation('ui')
  const navigate = useNavigate()
  const { open, close, containerRef, triggerProps } = usePopover()
  // "Plugin settings" entry for the plugin page that is open (core 1.8 UX).
  const { target: pluginTarget, open: openPluginSettings } = usePluginSettingsTarget()
  const [pluginDialog, setPluginDialog] = useState(false)

  const { data: me } = useQuery({ queryKey: ['me'], queryFn: getMe })
  const { data: access } = useAccess()

  async function handleLogout() {
    try {
      await logout()
    } finally {
      // The local session is gone either way; never strand the user on a page
      // whose requests now fail because the logout call itself errored.
      navigate('/login', { replace: true })
    }
  }

  const initials = (me?.full_name || me?.username || '?')
    .split(' ')
    .map((s) => s[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  const label = t('profile_menu.label', { defaultValue: 'Profil' })
  const PluginIcon = pluginTarget?.plugin.icon ? getPluginIcon(pluginTarget.plugin.icon) : SlidersHorizontal

  return (
    <div className={POPOVER_WRAP} ref={containerRef}>
      <button type="button" className="lx-icon-btn" title={label} aria-label={label} data-lx-profile-trigger {...triggerProps}>
        {me ? <span className="text-xs font-semibold">{initials}</span> : <User size={18} aria-hidden />}
      </button>

      {open && (
        <div className={`${POPOVER_PANEL} w-72`}>
          {/* Identity */}
          <div className="px-3 py-3 border-b border-[var(--lx-border-soft)]">
            <p className="text-sm font-semibold text-[var(--lx-text)] truncate">
              {me?.full_name || me?.username || '…'}
            </p>
            <p className="text-2xs text-[var(--lx-text-muted)] truncate">@{me?.username}</p>
            {me?.email && <p className="text-2xs text-[var(--lx-text-muted)] truncate">{me.email}</p>}
            {me?.roles && me.roles.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {me.roles.map((r) => (
                  <span key={r} className="lx-badge lx-badge--muted">
                    {r}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Plugin settings of the page that is open — the standard entry point */}
          {pluginTarget && (
            <div className="py-1 border-b border-[var(--lx-border-soft)]">
              <button
                type="button"
                onClick={() => {
                  close()
                  openPluginSettings(() => setPluginDialog(true))
                }}
                className={`${POPOVER_ITEM} !items-start`}
              >
                <PluginIcon size={15} className="mt-0.5 shrink-0 text-[var(--lx-accent)]" aria-hidden />
                <span className="min-w-0">
                  <span className="block text-[var(--lx-text)] truncate">
                    {t('shell.plugin_settings', { name: pluginTarget.plugin.name })}
                  </span>
                  <span className="block text-2xs text-[var(--lx-text-muted)] leading-snug">
                    {pluginTarget.route ? t('shell.plugin_settings_desc_route') : t('shell.plugin_settings_desc_dialog')}
                  </span>
                </span>
              </button>
            </div>
          )}

          {/* Links */}
          <div className="py-1">
            <Link to="/settings" onClick={close} className={POPOVER_ITEM}>
              <Settings size={15} aria-hidden />
              {t('nav.settings')}
            </Link>
            {/* Same gate as the sidebar entry — a link that bounces is worse than none. */}
            {can(access, 'feature:users.view') && (
              <Link to="/users" onClick={close} className={POPOVER_ITEM}>
                <Users size={15} aria-hidden />
                {t('nav.users')}
              </Link>
            )}
            {/* One password form (Settings → Profile), with its confirmation and
                length rules, instead of a second, laxer one in this menu. */}
            <Link to="/settings?section=profile" onClick={close} className={POPOVER_ITEM}>
              <KeyRound size={15} aria-hidden />
              {t('profile_section.pw_title')}
            </Link>
          </div>

          {/* Logout */}
          <div className="py-1 border-t border-[var(--lx-border-soft)]">
            <button type="button" onClick={handleLogout} className={`${POPOVER_ITEM} hover:!text-[var(--lx-state-down)]`}>
              <LogOut size={15} aria-hidden />
              {t('nav.logout')}
            </button>
          </div>
        </div>
      )}

      {pluginDialog && pluginTarget && (
        <PluginSettingsModal
          pluginId={pluginTarget.plugin.id}
          pluginName={pluginTarget.plugin.name}
          onClose={() => setPluginDialog(false)}
        />
      )}
    </div>
  )
}
