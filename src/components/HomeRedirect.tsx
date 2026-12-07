import { Navigate, useLocation } from 'react-router-dom'
import { bounceTarget } from '../lib/homeRoute'
import { useHomeRoute } from '../lib/useHomeRoute'

/**
 * Redirect to the start page (or, for a permission bounce from `from`, to a
 * page that cannot bounce again). Renders nothing while the start page is still
 * being resolved.
 */
export default function HomeRedirect({ fresh = false, bounce = false }: { fresh?: boolean; bounce?: boolean }) {
  const { pathname } = useLocation()
  const { route, ready } = useHomeRoute({ fresh })
  if (!ready) return null
  return <Navigate to={bounce ? bounceTarget(pathname, route) : route} replace />
}
