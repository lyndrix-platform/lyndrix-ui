// The settings overview as data: one list, shown as the overview and as the rail
// beside an open section.
import { Settings, Palette, ShieldCheck, Puzzle, User, Users, Info, Bell, Smartphone, Network, Cable, LayoutDashboard, LayoutGrid } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { can, type AccessView } from '../../lib/access'
import { isNativeApp } from '../../lib/nativeBridge'
import { normalizeKind } from '../../lib/pluginFilters'
import type { PluginOut } from '../../lib/types'

export interface HubItem {
  id: string
  /** i18n key and German fallback (the catalog comes from core and may be older). */
  label: [string, string]
  description: [string, string]
  Icon: LucideIcon
  to: string
}

export interface HubGroup {
  id: string
  title: [string, string]
  items: HubItem[]
}

const section = (id: string) => `/settings?section=${id}`

export function settingsHub(access: AccessView | undefined, plugins: PluginOut[] | undefined): HubGroup[] {
  const admin = can(access, 'admin:read')
  const manage = can(access, 'feature:plugins.manage')
  const installed = (kind: string) => (plugins ?? []).some((p) => p.type === 'PLUGIN' && normalizeKind(p.kind) === kind)
  const when = (show: boolean, item: HubItem): HubItem[] => (show ? [item] : [])

  const groups: HubGroup[] = [
    {
      id: 'extensions',
      title: ['settings.group_extensions', 'Erweiterungen'],
      items: [
        // Without plugin management the configuration stays a settings section.
        ...when(admin && !manage, {
          id: 'plugins', Icon: Puzzle, to: section('plugins'),
          label: ['settings.plugins', 'Plugins'],
          description: ['settings.hub_plugins_config_desc', 'Welche Plugins die Plattform selbst installiert'],
        }),
        ...when(manage, {
          id: 'plugins', Icon: Puzzle, to: '/plugins',
          label: ['settings.hub_plugins', 'Plugins & Integrationen'],
          description: ['settings.hub_plugins_desc', 'Installieren, aktivieren, aktualisieren und einstellen'],
        }),
        ...when(manage && installed('connector'), {
          id: 'connectors', Icon: Cable, to: '/plugins?kind=connector',
          label: ['settings.hub_connectors', 'Konnektoren'],
          description: ['settings.hub_connectors_desc', 'Anbindungen an andere Systeme'],
        }),
        ...when(manage && installed('dashboard'), {
          id: 'dashboards', Icon: LayoutDashboard, to: '/plugins?kind=dashboard',
          label: ['settings.hub_dashboards', 'Dashboards'],
          description: ['settings.hub_dashboards_desc', 'Dashboard-Plugins und ihre Einstellungen'],
        }),
        ...when(manage && installed('card'), {
          id: 'cards', Icon: LayoutGrid, to: '/plugins?kind=card',
          label: ['settings.hub_cards', 'Karten'],
          description: ['settings.hub_cards_desc', 'Zusätzliche Karten für Dashboards'],
        }),
      ],
    },
    {
      id: 'access',
      title: ['settings.group_access', 'Konto & Zugriff'],
      items: [
        ...when(can(access, 'feature:users.view'), {
          id: 'users', Icon: Users, to: '/users',
          label: ['settings.hub_users', 'Benutzer & Rechte'],
          description: ['settings.hub_users_desc', 'Konten, Gruppen und Berechtigungen'],
        }),
        ...when(admin, {
          id: 'auth', Icon: ShieldCheck, to: section('auth'),
          label: ['settings.security', 'Sicherheit'],
          description: ['settings.security_desc', 'Anmeldeverfahren und Freigaben'],
        }),
        {
          id: 'profile', Icon: User, to: section('profile'),
          label: ['settings.profile', 'Profil'],
          description: ['settings.profile_desc', 'Name, Passwort und eigene API-Schlüssel'],
        },
      ],
    },
    {
      id: 'system',
      title: ['settings.group_system', 'System'],
      items: [
        ...when(admin, {
          id: 'general', Icon: Settings, to: section('general'),
          label: ['settings.general', 'Allgemein'],
          description: ['settings.general_desc', 'Grundeinstellungen der Plattform'],
        }),
        ...when(admin, {
          id: 'notifications', Icon: Bell, to: section('notifications'),
          label: ['settings.notifications', 'Benachrichtigungen'],
          description: ['settings.notifications_desc', 'Kanäle und Zustellung'],
        }),
        {
          id: 'appearance', Icon: Palette, to: section('appearance'),
          label: ['settings.appearance', 'Darstellung'],
          description: ['settings.appearance_desc', 'Design, Hintergrund und Startseite'],
        },
        ...when(admin, {
          id: 'cluster', Icon: Network, to: section('cluster'),
          label: ['settings.cluster', 'Cluster'],
          description: ['settings.cluster_desc', 'Instanzen, Leader und Verteilung der Plugins'],
        }),
        {
          id: 'info', Icon: Info, to: section('info'),
          label: ['settings.info', 'System Info'],
          description: ['settings.info_desc', 'Versionen, Laufzeit und Verbindungen'],
        },
        ...when(isNativeApp(), {
          id: 'native', Icon: Smartphone, to: section('native'),
          label: ['settings.native', 'App'],
          description: ['settings.native_desc', 'Verbindung dieser App zum Server'],
        }),
      ],
    },
  ]
  return groups.filter((g) => g.items.length > 0)
}
