import { useEffect, useRef, useState } from 'react'
import { Menu } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import Sidebar from './Sidebar'
import Header from './Header'
import LyndrixLogo from '../LyndrixLogo'
import NotificationBell from '../NotificationBell'
import ProfileMenu from '../ProfileMenu'
import ToastStack from '../ToastStack'
import PanelLauncher from '../panels/PanelLauncher'
import { useAppTitle } from '../../lib/useAppTitle'
import { useIsDesktop } from '../../lib/useIsDesktop'
import { useEscapeLayer, useModalFocus } from '../../lib/overlay'

interface Props {
  children: React.ReactNode
}

const COLLAPSE_KEY = 'lyndrix_sidebar_collapsed'

const gridBg: React.CSSProperties = {
  backgroundImage: [
    'linear-gradient(color-mix(in srgb, var(--lx-accent) 3%, transparent) 1px, transparent 1px)',
    'linear-gradient(90deg, color-mix(in srgb, var(--lx-accent) 3%, transparent) 1px, transparent 1px)',
  ].join(','),
  backgroundSize: '40px 40px',
}

export default function AppShell({ children }: Props) {
  const { t } = useTranslation('ui')
  const appName = useAppTitle()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  // AppShell remounts on every top-level navigation, so the collapsed state
  // must live in localStorage to survive across routes.
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem(COLLAPSE_KEY) === '1',
  )
  // The collapsed (icon-only) mode is a desktop affordance. On mobile the
  // sidebar is a full-width drawer, so labels must always show — otherwise a
  // collapsed-on-desktop state (persisted in localStorage) would render the
  // mobile drawer as icons only.
  const isDesktop = useIsDesktop()
  const effectiveCollapsed = collapsed && isDesktop

  // Below `md` the sidebar is a modal drawer: while open it takes focus, traps
  // Tab and closes on Escape; while closed it is inert, so its off-screen links
  // are neither tabbable nor read out.
  const drawerRef = useRef<HTMLElement>(null)
  const drawerOpen = sidebarOpen && !isDesktop
  useEscapeLayer(drawerOpen, () => setSidebarOpen(false))
  useModalFocus(drawerRef, drawerOpen)
  useEffect(() => {
    if (drawerRef.current) drawerRef.current.inert = !isDesktop && !sidebarOpen
  }, [isDesktop, sidebarOpen])

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev
      localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0')
      return next
    })
  }

  return (
    <div className="flex h-screen supports-[height:100dvh]:h-[100dvh] overflow-hidden">
      {/* Mobile backdrop */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-[calc(var(--lx-z-drawer)-1)] bg-[var(--lx-scrim)] md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden
        />
      )}

      {/* Sidebar */}
      <aside
        ref={drawerRef}
        tabIndex={-1}
        aria-label={t('shell.navigation', { defaultValue: 'Navigation' })}
        className={[
          'fixed inset-y-0 left-0 z-drawer md:z-nav w-64 max-w-[85vw] shrink-0 outline-none',
          'bg-[var(--lx-surface-glass)] backdrop-blur-[var(--lx-glass-blur)] border-r border-[var(--lx-glass-border)]',
          'transition-transform duration-200 ease-in-out',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full',
          'md:relative md:max-w-none md:translate-x-0 md:transition-[width] md:duration-200',
          collapsed ? 'md:w-14' : 'md:w-56',
        ].join(' ')}
      >
        <Sidebar onClose={() => setSidebarOpen(false)} collapsed={effectiveCollapsed} />
      </aside>

      {/* Main area */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* Mobile topbar — positioned and on the header layer so its popovers
            anchor to it and paint above the page (its backdrop-filter makes it a
            stacking context of its own). */}
        <div className="md:hidden relative z-header flex items-center gap-2 px-2 py-1.5 border-b border-[var(--lx-glass-border)] shrink-0 bg-[var(--lx-surface-glass)] backdrop-blur-[var(--lx-glass-blur)] lx-safe-top lx-safe-x [--lx-safe-top-base:0.375rem] [--lx-safe-x-base:0.5rem]">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="lx-icon-btn"
            aria-label={t('shell.open_nav')}
            aria-expanded={drawerOpen}
            data-lx-nav-toggle
          >
            <Menu size={20} aria-hidden />
          </button>
          <LyndrixLogo size={18} />
          <span
            className="font-semibold tracking-tight truncate"
            style={{
              background: 'linear-gradient(135deg, var(--lx-accent), var(--lx-accent-2))',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            }}
          >
            {appName}
          </span>
          {/* Same account controls as the desktop header: without them a phone
              user could neither read notifications nor sign out. Panels open as
              a bottom sheet here. */}
          <div className="ml-auto flex items-center shrink-0">
            {!isDesktop && (
              <>
                <PanelLauncher />
                <NotificationBell />
                <ProfileMenu />
              </>
            )}
          </div>
        </div>

        {/* Desktop header */}
        <Header onToggleSidebar={toggleCollapsed} showMenus={isDesktop} />

        {/* Scrollable page content */}
        <main className="flex-1 overflow-y-auto bg-[var(--lx-content-veil)]" style={gridBg}>
          {children}
        </main>
      </div>

      <ToastStack />
    </div>
  )
}
