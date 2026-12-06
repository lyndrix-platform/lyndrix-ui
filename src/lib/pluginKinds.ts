import type { TFunction } from 'i18next'
import type { PluginKind } from './pluginFilters'

// Kind labels and one-line descriptions. The catalogs come from the core
// (ui namespace, plugins_page.kinds.<kind>.label / .description); the defaults
// below only show while a catalog lacks the key.
const KIND_DEFAULTS: Record<PluginKind, { label: string; description: string }> = {
  app: { label: 'App', description: 'Eigenständige Anwendung mit eigenen Seiten.' },
  connector: { label: 'Konnektor', description: 'Bindet einen externen Dienst oder ein System an.' },
  card: { label: 'Karte', description: 'Karte für das Dashboard.' },
  dashboard: { label: 'Dashboard-Vorlage', description: 'Vorlage für eine Dashboard-Seite.' },
  notifier: { label: 'Benachrichtigung', description: 'Verschickt Benachrichtigungen über einen Kanal.' },
  service: { label: 'Dienst', description: 'Dienst im Hintergrund, meist ohne eigene Oberfläche.' },
  theme: { label: 'Theme', description: 'Farben und Erscheinungsbild der Oberfläche.' },
}

export function kindLabel(t: TFunction, kind: PluginKind): string {
  return t(`plugins_page.kinds.${kind}.label`, { defaultValue: KIND_DEFAULTS[kind].label })
}

export function kindDescription(t: TFunction, kind: PluginKind): string {
  return t(`plugins_page.kinds.${kind}.description`, { defaultValue: KIND_DEFAULTS[kind].description })
}

