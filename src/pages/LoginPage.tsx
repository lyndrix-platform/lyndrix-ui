import { useId, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { KeyRound } from 'lucide-react'
import { login } from '../lib/auth'
import { ApiError, NetworkError, apiFetch } from '../lib/api'
import AuthFrame from '../components/AuthFrame'

interface AuthProviderInfo {
  id: string
  kind: 'credentials' | 'redirect'
  label: string
}

/** Kick off the SSO flow: the core validates our origin against its CORS
 *  allowlist, binds PKCE+state to this flow and redirects to the IdP. `next` is
 *  `/` so the root redirect picks the user's start page after sign-in. */
function startSso(next = '/') {
  const cb = `${window.location.origin}/auth/callback`
  window.location.href = `/api/auth/oidc/start?redirect_uri=${encodeURIComponent(cb)}&next=${encodeURIComponent(next)}`
}

export default function LoginPage() {
  const { t } = useTranslation('ui')
  const navigate = useNavigate()
  const formId = useId()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // Which providers are configured (unauthenticated discovery). The
  // credentials form serves local + LDAP alike (the core runs the full
  // provider chain); each redirect provider gets its own SSO button.
  const { data: providerData } = useQuery({
    queryKey: ['auth-providers'],
    queryFn: () =>
      apiFetch<{ providers: AuthProviderInfo[] }>('/api/auth/providers', { skipAuth: true }),
    staleTime: 60_000,
    retry: 1,
  })
  const ssoProviders = (providerData?.providers ?? []).filter((p) => p.kind === 'redirect')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await login(username, password)
      navigate('/', { replace: true })
    } catch (err) {
      // Say what happened in the user's terms; the raw "Unauthorized" helped no one.
      if (err instanceof ApiError && err.status === 401) {
        setError(t('login.invalid_credentials', { defaultValue: 'Benutzername oder Passwort ist falsch.' }))
      } else if (err instanceof NetworkError) {
        setError(
          t('login.unreachable', {
            defaultValue: 'Der Server ist nicht erreichbar. Verbindung prüfen und erneut versuchen.',
          }),
        )
      } else {
        setError(
          err instanceof Error && err.message
            ? err.message
            : t('login.failed', { defaultValue: 'Anmeldung fehlgeschlagen.' }),
        )
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthFrame subtitle={t('login.prompt', { defaultValue: 'Melden Sie sich an' })}>
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label htmlFor={`${formId}-user`} className="lx-label">
          {t('login.username', { defaultValue: 'Benutzername' })}
        </label>
        <input
          id={`${formId}-user`}
          name="username"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          autoFocus
          className="lx-input"
        />
      </div>

      <div>
        <label htmlFor={`${formId}-pass`} className="lx-label">
          {t('login.password', { defaultValue: 'Passwort' })}
        </label>
        <input
          id={`${formId}-pass`}
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          className="lx-input"
        />
      </div>

      {error && (
        <p
          role="alert"
          className="text-sm text-[var(--lx-text)] bg-lx-state-down/10 border border-lx-state-down/30 px-3 py-2 rounded-md"
        >
          {error}
        </p>
      )}

      <button type="submit" disabled={loading} className="lx-btn lx-btn--primary lx-btn--block mt-2">
        {loading
          ? t('login.submitting', { defaultValue: 'Anmelden…' })
          : t('login.submit', { defaultValue: 'Anmelden' })}
      </button>
    </form>

    {ssoProviders.length > 0 && (
      <div className="mt-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="h-px flex-1 bg-[var(--lx-border-soft)]" />
          <span className="text-2xs uppercase tracking-wide text-[var(--lx-text-muted)]">
            {t('login.or', { defaultValue: 'oder' })}
          </span>
          <div className="h-px flex-1 bg-[var(--lx-border-soft)]" />
        </div>
        <div className="flex flex-col gap-2">
          {ssoProviders.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => startSso()}
              className="lx-btn lx-btn--secondary lx-btn--block"
            >
              <KeyRound size={15} aria-hidden />
              {t('login.sso_with', { provider: p.label, defaultValue: 'Mit {{provider}} anmelden' })}
            </button>
          ))}
        </div>
      </div>
    )}
    </AuthFrame>
  )
}
