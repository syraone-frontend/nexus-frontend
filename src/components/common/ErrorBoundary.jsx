import { Component } from 'react';

/**
 * Catches render-time errors in the subtree and shows a styled fallback.
 * Class component is required — hooks cannot implement error boundaries.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Surface in dev; a monitoring hook (e.g. Sentry) can be wired here later.
    if (import.meta.env.DEV) {
      console.error('[ErrorBoundary]', error, info);
    }
  }

  handleReset = () => {
    this.setState({ error: null });
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.error) return this.props.children;

    const message = this.state.error?.message || 'An unexpected error occurred.';

    return (
      <div
        role="alert"
        className="min-h-screen flex items-center justify-center px-6"
        style={{ backgroundColor: '#0a0f1a' }}
      >
        <div className="max-w-md w-full rounded-xl border border-white/[0.06] bg-white/[0.02] p-8 text-center">
          <div
            aria-hidden="true"
            className="mx-auto mb-5 flex size-12 items-center justify-center rounded-full border border-rose-400/20 bg-rose-400/10"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fb7185" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <h1 className="text-sm font-semibold tracking-wide text-white/80 mb-2">
            Something went wrong
          </h1>
          <p className="text-xs text-white/40 mb-6 break-words">{message}</p>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={this.handleReset}
              className="px-3 py-1.5 rounded-md text-[11px] font-medium text-white/80 border border-white/[0.08] hover:bg-white/[0.04] transition-colors"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-3 py-1.5 rounded-md text-[11px] font-semibold text-black transition-colors"
              style={{ backgroundColor: '#c9a84c' }}
            >
              Reload page
            </button>
          </div>
        </div>
      </div>
    );
  }
}
