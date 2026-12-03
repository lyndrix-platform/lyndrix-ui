import { Component, Fragment, type ErrorInfo, type ReactNode } from 'react'
import i18n from 'i18next'

interface State { error: Error | null; resetKey: number }
interface Props {
  children: ReactNode
  /** Changes when the user navigates. A crashed view must not follow them to
   *  the next page: the boundary resets whenever this value changes. */
  resetOn?: string
}

/**
 * General page-level error boundary. A render error in any single page (e.g. a
 * bad API shape) is caught here and shown as an inline fallback with a retry
 * action, instead of throwing past the router and blanking the whole app.
 *
 * Retry bumps `resetKey`, which is the key of the fragment wrapping the children,
 * forcing React to unmount and remount the subtree. A plain `error: null` reset
 * would re-render the same (still-broken) children and immediately re-throw for
 * any deterministic error; remounting re-runs effects/queries so a transient
 * failure can actually recover.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, resetKey: 0 }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary] render error', error, info)
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetOn !== this.props.resetOn) {
      this.setState((s) => ({ error: null, resetKey: s.resetKey + 1 }))
    }
  }

  private retry = () => {
    this.setState((s) => ({ error: null, resetKey: s.resetKey + 1 }))
  }

  render() {
    if (this.state.error) {
      return (
        <div role="alert" className="max-w-lg mx-auto px-6 py-16 text-center">
          <p className="text-sm font-semibold text-[var(--lx-text)] mb-1">
            {i18n.t('errors.view_crashed', { ns: 'ui', defaultValue: 'Diese Ansicht ist abgestürzt' })}
          </p>
          <p className="text-xs text-[var(--lx-text-muted)] mb-4 break-words">{this.state.error.message}</p>
          <button type="button" onClick={this.retry} className="lx-btn lx-btn--secondary lx-btn--sm">
            {i18n.t('plugin_runtime.retry', { ns: 'ui', defaultValue: 'Erneut versuchen' })}
          </button>
        </div>
      )
    }
    return <Fragment key={this.state.resetKey}>{this.props.children}</Fragment>
  }
}
