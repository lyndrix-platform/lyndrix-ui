import { cloneElement, isValidElement, useId } from 'react'
import { Lock } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export const inputCls = 'lx-input'

export function SectionTitle({ children }: { children: React.ReactNode }) {
  // h2: sections sit directly under the page's h1.
  return <h2 className="lx-section-title mb-4">{children}</h2>
}

export function Card({ children }: { children: React.ReactNode }) {
  // No hover lift: a card that holds a form is not itself a control.
  return <div className="lx-card p-4 sm:p-6">{children}</div>
}

export function EnvBadge() {
  const { t } = useTranslation('ui')
  return (
    <span
      title={t('common.env_locked_title')}
      className="inline-flex items-center gap-0.5 text-3xs text-[var(--lx-warning-text)] bg-lx-warning/10 px-1.5 py-0.5 rounded"
    >
      <Lock size={9} aria-hidden />
      ENV
    </span>
  )
}

/**
 * Renders the active environment variable for a locked setting, e.g.
 * `LOG_LEVEL="DEBUG" — cannot be changed here`. Used by every settings field
 * (text, select, checkbox) so the env display stays identical across sections.
 */
export function EnvHint({ envVar, envValue }: { envVar: string; envValue?: string }) {
  const { t } = useTranslation('ui')
  return (
    <p className="mt-0.5 text-3xs flex items-center gap-1.5 flex-wrap">
      <code className="font-mono bg-lx-warning/10 px-1.5 py-0.5 rounded text-[var(--lx-warning-text)] text-3xs leading-none break-all">
        {envVar}
        {envValue !== undefined ? `="${envValue}"` : ''}
      </code>
      <span className="text-[var(--lx-text-muted)]">{t('common.env_locked_hint')}</span>
    </p>
  )
}

export function Field({
  label,
  children,
  hint,
  locked,
  envVar,
  envValue,
}: {
  label: string
  children: React.ReactNode
  hint?: string
  locked?: boolean
  envVar?: string
  envValue?: string
}) {
  // Tie the label to its control. A bare input/select/textarea child gets an id
  // (its own is kept) and the hint as its description; any other child — a
  // wrapper, several controls — is named as a group instead.
  const autoId = useId()
  const labelId = `${autoId}-label`
  const hintId = `${autoId}-hint`
  let control = children
  let controlId: string | undefined
  if (
    isValidElement<Record<string, unknown>>(children) &&
    typeof children.type === 'string' &&
    ['input', 'select', 'textarea'].includes(children.type)
  ) {
    controlId = (children.props.id as string | undefined) ?? autoId
    control = cloneElement(children, {
      id: controlId,
      'aria-describedby': children.props['aria-describedby'] ?? (hint ? hintId : undefined),
    })
  }
  return (
    <div
      className="flex flex-col gap-1"
      role={controlId ? undefined : 'group'}
      aria-labelledby={controlId ? undefined : labelId}
    >
      <div className="flex items-center gap-1.5">
        <label id={labelId} htmlFor={controlId} className="text-xs font-medium text-[var(--lx-text-muted)]">
          {label}
        </label>
        {locked && <EnvBadge />}
      </div>
      {control}
      {locked && envVar && <EnvHint envVar={envVar} envValue={envValue} />}
      {hint && (
        <p id={hintId} className="text-2xs text-[var(--lx-text-muted)]">
          {hint}
        </p>
      )}
    </div>
  )
}

export function SaveButton({ onClick, loading }: { onClick: () => void; loading: boolean }) {
  const { t } = useTranslation('ui')
  return (
    <button type="button" onClick={onClick} disabled={loading} className="lx-btn lx-btn--primary mt-4">
      {loading ? t('common.saving') : t('common.save')}
    </button>
  )
}

export function StatusMsg({ ok, msg }: { ok: boolean; msg: string }) {
  return (
    <p
      role={ok ? 'status' : 'alert'}
      className={`mt-2 text-sm px-3 py-2 rounded-md border text-[var(--lx-text)] ${
        ok ? 'bg-lx-state-up/10 border-lx-state-up/30' : 'bg-lx-state-down/10 border-lx-state-down/30'
      }`}
    >
      {msg}
    </p>
  )
}
