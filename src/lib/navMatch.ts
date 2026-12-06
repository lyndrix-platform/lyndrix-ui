// Active state for sidebar entries whose target carries a query string.
//
// Several entries may share one path and differ only in the query
// (`/apps/x/dashboards?dashboard=a` and `…?dashboard=b`). React Router's own
// active check looks at the path alone and would light them all up at once.

/** Split an in-shell target into path and query (hash dropped). */
export function splitTarget(target: string): { path: string; query: string } {
  const noHash = target.split('#', 1)[0]
  const at = noHash.indexOf('?')
  const rawPath = at === -1 ? noHash : noHash.slice(0, at)
  const path = rawPath.length > 1 && rawPath.endsWith('/') ? rawPath.slice(0, -1) : rawPath
  return { path, query: at === -1 ? '' : noHash.slice(at + 1) }
}

/**
 * True when the current location is this target: same path, and every query
 * parameter the target names has the same value in the location. Parameters the
 * location has in addition (a tab, a filter) do not matter.
 */
export function targetIsCurrent(target: string, pathname: string, search: string): boolean {
  const want = splitTarget(target)
  const here = splitTarget(pathname)
  if (want.path !== here.path) return false
  const wanted = new URLSearchParams(want.query)
  const current = new URLSearchParams(search)
  for (const [key, value] of wanted) {
    if (current.get(key) !== value) return false
  }
  return true
}
