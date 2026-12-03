import type { ReactNode } from 'react'

/**
 * Title block of a shell page. One implementation so every page reflows the
 * same way: on a narrow screen the actions drop under the title instead of
 * squeezing it into a column of single words.
 */
export default function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
      <div className="min-w-0 grow basis-64">
        <h1 className="text-xl font-semibold text-[var(--lx-text)] tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-[var(--lx-text-muted)] mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 max-w-full">{actions}</div>}
    </div>
  )
}
