import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { getPlugins, apiFetch } from '../../../lib/api'
import { useAccess } from '../../../lib/access'
import { preferencesClient } from '../../../lib/preferences'
import {
  DEFAULT_HOME_ROUTE,
  HOME_ROUTE_PREF_KEY,
  isRouteOpenable,
  listHomeOptions,
  readHomePreference,
  routePathname,
} from '../../../lib/homeRoute'
import { ME_PREFERENCES_KEY } from '../../../lib/useHomeRoute'
import type { NavEntryOut } from '../../../lib/types'
import { Card, Field, SectionTitle, StatusMsg, inputCls } from '../shared'

/** "Start page": where the user lands after sign-in. Stored as the account
 *  preference `home.route`; empty = follow the system default. Only pages the
 *  user may open are offered — there is no free-text entry. */
export default function StartPageCard() {
  const { t } = useTranslation('ui')
  const qc = useQueryClient()
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null)

  const { data: access } = useAccess()
  const { data: plugins } = useQuery({ queryKey: ['plugins'], queryFn: getPlugins })
  const { data: navEntries } = useQuery({
    queryKey: ['nav'],
    queryFn: () => apiFetch<{ entries: NavEntryOut[] }>('/api/nav').then((r) => r.entries ?? []),
    retry: false,
  })
  const { data: prefs } = useQuery({
    queryKey: ME_PREFERENCES_KEY,
    queryFn: () => preferencesClient.getPreferences(),
    retry: false,
  })

  const ctx = { access, plugins, navEntries }
  const options = listHomeOptions(ctx)
  const stored = readHomePreference(prefs) ?? ''
  const systemHome = access?.home_route

  const dashboardLabel = t('profile_section.start_page_dashboard', { defaultValue: 'Dashboard (integriert)' })
  const labelFor = (route: string) =>
    routePathname(route) === DEFAULT_HOME_ROUTE
      ? dashboardLabel
      : (options.find((o) => o.route === route)?.label ?? route)

  // What "system default" currently leads to for this user.
  const systemTarget =
    systemHome && isRouteOpenable(systemHome, ctx) ? systemHome : DEFAULT_HOME_ROUTE
  const systemLabel = t('profile_section.start_page_system', {
    target: labelFor(systemTarget),
    defaultValue: 'Systemstandard ({{target}})',
  })

  // A stored page that is gone or no longer permitted stays visible (and
  // selected) so the select reflects the truth; the shell ignores it meanwhile.
  const storedKnown =
    stored === '' || routePathname(stored) === DEFAULT_HOME_ROUTE || options.some((o) => o.route === stored)

  const saveMut = useMutation({
    mutationFn: (route: string) =>
      route === ''
        ? preferencesClient.deletePath(HOME_ROUTE_PREF_KEY)
        : preferencesClient.setPath(HOME_ROUTE_PREF_KEY, route),
    onSuccess: () => {
      setStatus({ ok: true, msg: t('profile_section.start_page_saved', { defaultValue: 'Startseite gespeichert.' }) })
      void qc.invalidateQueries({ queryKey: ME_PREFERENCES_KEY })
    },
    onError: (e) =>
      setStatus({ ok: false, msg: e instanceof Error ? e.message : t('common.error') }),
  })

  return (
    <Card>
      <SectionTitle>{t('profile_section.start_page_title', { defaultValue: 'Startseite' })}</SectionTitle>
      <Field
        label={t('profile_section.start_page_label', { defaultValue: 'Nach der Anmeldung öffnen' })}
        hint={t('profile_section.start_page_hint', {
          defaultValue: 'Gilt nur für dein Konto. Das Dashboard bleibt immer über die Seitenleiste erreichbar.',
        })}
      >
        <select
          className={inputCls}
          value={stored}
          disabled={saveMut.isPending}
          onChange={(e) => {
            setStatus(null)
            saveMut.mutate(e.target.value)
          }}
        >
          <option value="">{systemLabel}</option>
          <option value={DEFAULT_HOME_ROUTE}>{dashboardLabel}</option>
          {!storedKnown && (
            <option value={stored} disabled>
              {t('profile_section.start_page_unavailable', {
                route: stored,
                defaultValue: '{{route}} (nicht verfügbar)',
              })}
            </option>
          )}
          {options.length > 0 && (
            <optgroup label={t('profile_section.start_page_group_plugins', { defaultValue: 'Plugin-Seiten' })}>
              {options.map((o) => (
                <option key={o.route} value={o.route}>
                  {o.label}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </Field>
      {status && <StatusMsg ok={status.ok} msg={status.msg} />}
    </Card>
  )
}
