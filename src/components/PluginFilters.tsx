import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Search, SearchX, X } from 'lucide-react'
import { kindDescription, kindLabel } from '../lib/pluginKinds'
import {
  hasActiveFilters,
  normalizeKind,
  normalizeTags,
  type PluginFilters,
  type PluginKind,
} from '../lib/pluginFilters'

// Filter controls shared by the installed list and the marketplace: search,
// kind chips, the active tag, a polite result count, and the empty result.

/** Kind badge of a plugin card; `app` is the default and carries no badge. */
export function KindBadge({ kind }: { kind: string | undefined }) {
  const { t } = useTranslation('ui')
  const k = normalizeKind(kind)
  if (k === 'app') return null
  return (
    <span className="lx-badge lx-badge--muted !text-[var(--lx-text)] shrink-0" title={kindDescription(t, k)}>
      {kindLabel(t, k)}
    </span>
  )
}

/** Clickable tag chips of a card; a click sets (or, when active, clears) the tag filter. */
export function TagChips({
  tags,
  activeTag,
  onSelect,
}: {
  tags: string[] | undefined
  activeTag: string | null
  onSelect: (tag: string | null) => void
}) {
  const { t } = useTranslation('ui')
  const list = normalizeTags(tags)
  if (list.length === 0) return null
  return (
    <ul className="flex gap-1 mt-2 flex-wrap" aria-label={t('plugins_page.tags_label', { defaultValue: 'Tags' })}>
      {list.map((tag) => {
        const on = activeTag?.toLowerCase() === tag.toLowerCase()
        return (
          <li key={tag}>
            <button
              type="button"
              aria-pressed={on}
              onClick={() => onSelect(on ? null : tag)}
              title={t('plugins_page.tag_filter_by', { tag, defaultValue: 'Nach Tag „{{tag}}“ filtern' })}
              className={[
                'lx-focus text-3xs px-2 py-0.5 rounded-full border transition-colors',
                on
                  ? 'border-[var(--lx-accent)] text-[var(--lx-text)] bg-lx-accent/15'
                  : 'border-transparent bg-[var(--lx-elevated-glass)] text-[var(--lx-text-muted)] hover:text-[var(--lx-text)] hover:border-[var(--lx-border)]',
              ].join(' ')}
            >
              {tag}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Debounced copy of a string — keeps the live region from announcing every keystroke. */
function useSettled(value: string, ms: number): string {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return settled
}

export interface FilterBarProps {
  filters: PluginFilters
  /** Merge a change into the filters. `replace` avoids a history entry (typing). */
  onChange: (patch: Partial<PluginFilters>, opts?: { replace?: boolean }) => void
  onClear: () => void
  /** Kinds that occur in the list being filtered, with counts (unfiltered). */
  kinds: Array<{ kind: PluginKind; count: number }>
  /** Size of the unfiltered list the kind counts add up to (the "All" chip). */
  kindTotal: number
  /** Items shown / available, for the result summary. */
  total: number
  shown: number
}

export function PluginFilterBar({ filters, onChange, onClear, kinds, kindTotal, total, shown }: FilterBarProps) {
  const { t } = useTranslation('ui')
  const searchId = useId()
  const kindLabelId = useId()

  const active = hasActiveFilters(filters)

  // The URL is the source of truth, but typing goes through local state: router
  // updates are transitions and a controlled input must not wait for one. The
  // text is written to the URL after a short pause; an external change (back,
  // forward, "clear") flows the other way.
  const [text, setText] = useState(filters.q)
  const emitted = useRef(filters.q)
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  })
  useEffect(() => {
    if (filters.q !== emitted.current) {
      emitted.current = filters.q
      setText(filters.q)
    }
  }, [filters.q])
  useEffect(() => {
    if (text === emitted.current) return
    const id = setTimeout(() => {
      emitted.current = text
      onChangeRef.current({ q: text }, { replace: true })
    }, 250)
    return () => clearTimeout(id)
  }, [text])
  // A single kind gives nothing to choose from — unless one is already set
  // (e.g. from a link), then it must stay removable.
  const showKinds = kinds.length > 1 || filters.kind !== null
  const kindEntries =
    filters.kind !== null && !kinds.some((k) => k.kind === filters.kind)
      ? [...kinds, { kind: filters.kind, count: 0 }]
      : kinds

  const summary = t('plugins_page.filter_result', {
    shown,
    total,
    defaultValue: '{{shown}} von {{total}} angezeigt',
  })
  const announced = useSettled(active ? summary : '', 400)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-52 max-w-md">
          <label htmlFor={searchId} className="sr-only">
            {t('plugins_page.search_label', { defaultValue: 'Plugins durchsuchen' })}
          </label>
          <Search
            size={14}
            aria-hidden
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--lx-text-muted)] pointer-events-none"
          />
          <input
            id={searchId}
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && text) setText('')
            }}
            placeholder={t('plugins_page.search_placeholder', { defaultValue: 'Name, ID, Beschreibung oder Tag' })}
            autoComplete="off"
            className="lx-input !pl-9"
          />
        </div>

        {filters.tag !== null && (
          <button
            type="button"
            onClick={() => onChange({ tag: null })}
            aria-label={t('plugins_page.tag_filter_remove', {
              tag: filters.tag,
              defaultValue: 'Tag-Filter „{{tag}}“ entfernen',
            })}
            className="lx-badge lx-focus cursor-pointer border-[var(--lx-accent)] bg-lx-accent/15 text-[var(--lx-text)] hover:opacity-80 transition-opacity py-1"
          >
            {t('plugins_page.tag_filter_active', { tag: filters.tag, defaultValue: 'Tag: {{tag}}' })}
            <X size={11} aria-hidden />
          </button>
        )}

        {/* With no result the empty state below carries the same action. */}
        {active && shown > 0 && (
          <button type="button" onClick={onClear} className="lx-btn lx-btn--ghost lx-btn--sm">
            {t('plugins_page.filter_clear', { defaultValue: 'Filter zurücksetzen' })}
          </button>
        )}

        <p className="text-xs text-[var(--lx-text-muted)] ml-auto" aria-hidden={!active}>
          {active ? summary : ''}
        </p>
        {/* Polite, debounced announcement of the result count. Always mounted so
            assistive tech registers the region before its text changes. */}
        <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {announced}
        </p>
      </div>

      {showKinds && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span id={kindLabelId} className="lx-eyebrow">
            {t('plugins_page.kind_filter_label', { defaultValue: 'Typ' })}
          </span>
          <div role="group" aria-labelledby={kindLabelId} className="flex flex-wrap gap-1.5">
            <KindChip
              on={filters.kind === null}
              onClick={() => onChange({ kind: null })}
              label={t('plugins_page.kind_all', { defaultValue: 'Alle' })}
              count={kindTotal}
            />
            {kindEntries.map(({ kind, count }) => (
              <KindChip
                key={kind}
                on={filters.kind === kind}
                onClick={() => onChange({ kind: filters.kind === kind ? null : kind })}
                label={kindLabel(t, kind)}
                count={count}
                title={kindDescription(t, kind)}
              />
            ))}
          </div>
        </div>
      )}
      {filters.kind !== null && (
        <p className="text-xs text-[var(--lx-text-muted)] -mt-1">{kindDescription(t, filters.kind)}</p>
      )}
    </div>
  )
}

function KindChip({
  on,
  onClick,
  label,
  count,
  title,
}: {
  on: boolean
  onClick: () => void
  label: string
  count: number
  title?: string
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      title={title}
      className={[
        'lx-focus inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors',
        on
          ? 'border-[var(--lx-accent)] bg-lx-accent/15 text-[var(--lx-text)]'
          : 'border-[var(--lx-glass-border)] text-[var(--lx-text)] hover:border-[var(--lx-border)]',
      ].join(' ')}
    >
      {label}
      <span className="font-mono text-3xs">{count}</span>
    </button>
  )
}

/** Nothing matches the current filters. */
export function FilteredEmpty({ onClear }: { onClear: () => void }) {
  const { t } = useTranslation('ui')
  return (
    <div className="lx-card lx-empty">
      <SearchX size={28} aria-hidden />
      <div>
        <p className="text-sm font-semibold text-[var(--lx-text)]">
          {t('plugins_page.filter_none_title', { defaultValue: 'Keine Plugins gefunden' })}
        </p>
        <p className="text-xs mt-1">
          {t('plugins_page.filter_none_hint', { defaultValue: 'Kein Plugin passt zu Suche und Filtern.' })}
        </p>
      </div>
      <button type="button" onClick={onClear} className="lx-btn lx-btn--secondary lx-btn--sm">
        {t('plugins_page.filter_clear', { defaultValue: 'Filter zurücksetzen' })}
      </button>
    </div>
  )
}
