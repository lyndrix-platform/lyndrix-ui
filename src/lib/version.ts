// Both values are injected by the build (vite.config.ts `define`). The version comes
// from package.json, the one place a release bumps, so the two cannot drift apart.
declare const __APP_VERSION__: string | undefined
declare const __BUILD_TIME__: string | undefined

export const APP_NAME = 'Lyndrix UI'
// 'dev' only outside a Vite build (the test runner bundles sources without `define`).
export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev'

export function versionInfo(): { name: string; version: string; buildTime: string } {
  const buildTime = typeof __BUILD_TIME__ !== 'undefined' ? __BUILD_TIME__ : 'unknown'
  return { name: APP_NAME, version: APP_VERSION, buildTime }
}
