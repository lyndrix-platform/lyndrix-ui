import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The shell's version as shown under Settings > Info: read from package.json, which
// is also what the release workflow tags and publishes.
const appVersion = (JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }).version

// API_PROXY_TARGET is set in docker/.env.dev when running in the container.
// In local dev (npm run dev) it defaults to the lyndrix-core dev server.
const apiTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:8081'

// lyndrix-ui is deployed standalone (nginx at /), so the build base defaults to '/'.
// VITE_BASE can override it (e.g. '/app/') if the SPA is ever embedded under a subpath.
export default defineConfig(() => ({
  base: process.env.VITE_BASE ?? '/',
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true as const,
    // Polling keeps hot reload reliable inside Docker / WSL2 volume mounts.
    watch: {
      usePolling: !!process.env.CHOKIDAR_USEPOLLING,
      interval: 300,
    },
    // Same-origin proxy, mirroring the prod nginx (docker/default.conf.template):
    // both /api and the backend-owned OIDC callback are forwarded to core, so the
    // OIDC redirect_uri is <frontend-origin>/auth/callback/oidc in dev AND prod.
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
        ws: true,
      },
      '/auth/callback/oidc': {
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
}))
