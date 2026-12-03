import type { ReactNode } from 'react'
import LyndrixLogo from './LyndrixLogo'

const gradientText: React.CSSProperties = {
  background: 'linear-gradient(135deg, var(--lx-accent), var(--lx-accent-2))',
  WebkitBackgroundClip: 'text',
  WebkitTextFillColor: 'transparent',
  backgroundClip: 'text',
}

const gridBg: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  backgroundImage: [
    'linear-gradient(color-mix(in srgb, var(--lx-accent) 4%, transparent) 1px, transparent 1px)',
    'linear-gradient(90deg, color-mix(in srgb, var(--lx-accent) 4%, transparent) 1px, transparent 1px)',
  ].join(','),
  backgroundSize: '40px 40px',
  maskImage: 'radial-gradient(ellipse 80% 80% at 50% 50%, black 20%, transparent 100%)',
}

function Orb({ className, tone }: { className: string; tone: string }) {
  return (
    <div
      aria-hidden
      className={`absolute pointer-events-none ${className}`}
      style={{
        background: `radial-gradient(circle, color-mix(in srgb, ${tone} 14%, transparent), transparent 70%)`,
        filter: 'blur(80px)',
        opacity: 0.5,
      }}
    />
  )
}

/**
 * The frame every pre-login screen shares (sign-in, Vault setup, Vault unseal):
 * backdrop, glass card and the Lyndrix lockup. The gradient is reserved for the
 * wordmark; a screen's own title is plain text under it.
 */
export default function AuthFrame({
  title,
  subtitle,
  wide = false,
  children,
}: {
  /** Screen title. Without one the wordmark is the page heading (sign-in). */
  title?: ReactNode
  subtitle?: ReactNode
  wide?: boolean
  children: ReactNode
}) {
  const Wordmark = title ? 'p' : 'h1'
  return (
    <div className="min-h-screen supports-[height:100dvh]:min-h-[100dvh] flex items-center justify-center relative overflow-hidden px-4 py-8">
      <div style={gridBg} aria-hidden />
      <Orb className="-top-[200px] -right-[200px] w-[600px] h-[600px]" tone="var(--lx-accent)" />
      <Orb className="-bottom-[200px] -left-[200px] w-[400px] h-[400px]" tone="var(--lx-accent-3)" />

      <main
        className={`relative z-10 w-full ${wide ? 'max-w-md' : 'max-w-sm'} p-6 sm:p-8 rounded-lg border border-[var(--lx-border-soft)] backdrop-blur-[var(--lx-blur-md)]`}
        style={{ background: 'var(--lx-surface-glass)' }}
      >
        <div className="flex items-center gap-3">
          <LyndrixLogo size={36} />
          <Wordmark className="text-2xl font-semibold tracking-tight" style={gradientText}>
            Lyndrix
          </Wordmark>
        </div>
        {title && <h1 className="text-base font-semibold text-[var(--lx-text)] mt-5">{title}</h1>}
        {subtitle && <p className={`text-sm text-[var(--lx-text-muted)] ${title ? 'mt-1' : 'mt-3'}`}>{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </main>
    </div>
  )
}
