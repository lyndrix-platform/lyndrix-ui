import { PanelLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import NotificationBell from '../NotificationBell'
import ProfileMenu from '../ProfileMenu'
import PanelLauncher from '../panels/PanelLauncher'

interface Props {
  onToggleSidebar: () => void
  /** False below `md`, where the mobile top bar hosts the menus instead — they
   *  must be mounted exactly once (each owns queries, an SSE handler and a dialog). */
  showMenus?: boolean
}

export default function Header({ onToggleSidebar, showMenus = true }: Props) {
  const { t } = useTranslation('ui')

  return (
    // data-lx-shell-header: the panel host measures this edge as its top bound.
    <header
      data-lx-shell-header
      className="hidden md:flex items-center justify-between shrink-0 relative z-header border-b border-[var(--lx-glass-border)] bg-[var(--lx-surface-glass)] backdrop-blur-[var(--lx-glass-blur)] px-4 py-2.5 lx-safe-top lx-safe-x [--lx-safe-top-base:0.625rem] [--lx-safe-x-base:1rem]"
    >
      <button
        type="button"
        onClick={onToggleSidebar}
        className="lx-icon-btn"
        title={t('shell.toggle_sidebar')}
        aria-label={t('shell.toggle_sidebar')}
      >
        <PanelLeft size={18} aria-hidden />
      </button>

      {showMenus && (
        <div className="flex items-center gap-2">
          <PanelLauncher />
          <NotificationBell />
          <ProfileMenu />
        </div>
      )}
    </header>
  )
}
