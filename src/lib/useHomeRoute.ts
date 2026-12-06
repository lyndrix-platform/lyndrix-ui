// React side of the start-page resolver (lib/homeRoute.ts): gathers the inputs
// the shell already loads and waits for them before answering.
import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { isLoggedIn } from './auth'
import { apiFetch, getPlugins } from './api'
import { useAccess } from './access'
import { preferencesClient } from './preferences'
import {
  DEFAULT_HOME_ROUTE,
  candidatesNeed,
  readHomePreference,
  resolveHomeRoute,
} from './homeRoute'
import type { NavEntryOut } from './types'

/** How long to wait for access / preferences / plugins before giving up and
 *  using the built-in dashboard. A slow or failing API must not strand the user
 *  on a blank screen. */
const HOME_RESOLVE_TIMEOUT_MS = 4000

export const ME_PREFERENCES_KEY = ['me-preferences'] as const

/**
 * The start page for the current user. `ready` is false while the inputs are
 * still loading (callers render nothing then, instead of flashing /dashboard and
 * jumping); `route` is `/dashboard` until ready. After the timeout `ready`
 * flips to true with whatever could be resolved (at worst `/dashboard`).
 *
 * `fresh` re-reads the preferences on mount — for the login landing, where the
 * cached document may belong to the previous user of this browser.
 */
export function useHomeRoute(opts: { fresh?: boolean } = {}): { route: string; ready: boolean } {
  const fresh = !!opts.fresh
  const loggedIn = isLoggedIn()
  const access = useAccess()
  const prefs = useQuery({
    queryKey: ME_PREFERENCES_KEY,
    queryFn: () => preferencesClient.getPreferences(),
    enabled: loggedIn,
    retry: false,
    refetchOnMount: fresh ? 'always' : true,
  })

  const candidates = {
    preference: readHomePreference(prefs.data),
    systemDefault: access.data?.home_route,
  }
  const need = candidatesNeed(candidates)

  // Shared keys with the shell (App, Sidebar): normally already cached.
  const plugins = useQuery({
    queryKey: ['plugins'],
    queryFn: getPlugins,
    enabled: loggedIn && need.plugins,
  })
  const nav = useQuery({
    queryKey: ['nav'],
    queryFn: () => apiFetch<{ entries: NavEntryOut[] }>('/api/nav').then((r) => r.entries ?? []),
    enabled: loggedIn && need.nav,
    retry: false,
  })

  const settled = (q: { isLoading: boolean; isFetching: boolean }, strict = false) =>
    !q.isLoading && !(strict && q.isFetching)
  const ready =
    settled(access) &&
    // A failed preferences read (older core) just means "no preference".
    settled(prefs, fresh) &&
    (!need.plugins || settled(plugins)) &&
    (!need.nav || settled(nav))

  const [timedOut, setTimedOut] = useState(false)
  useEffect(() => {
    if (ready) return
    const id = setTimeout(() => setTimedOut(true), HOME_RESOLVE_TIMEOUT_MS)
    return () => clearTimeout(id)
  }, [ready])

  if (!ready && !timedOut) return { route: DEFAULT_HOME_ROUTE, ready: false }
  return {
    route: resolveHomeRoute(candidates, {
      access: access.data,
      plugins: plugins.data,
      navEntries: nav.data,
    }),
    ready: true,
  }
}
